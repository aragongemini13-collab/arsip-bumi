"""Gemini REST client with model fallback + auto-discovery (keeps working when model names change)."""
import json, os, re, time, requests
from common import cfg, log

API = 'https://generativelanguage.googleapis.com/v1beta'
def _key():
    k = os.environ.get('GEMINI_API_KEY', '').strip()
    if not k: raise SystemExit('GEMINI_API_KEY belum diisi (GitHub > Settings > Secrets)')
    return k

_discovered = None
def discover():
    """newest pro/flash text models that support generateContent"""
    global _discovered
    if _discovered is not None: return _discovered
    try:
        r = requests.get(f'{API}/models', params={'key': _key(), 'pageSize': 200}, timeout=60); r.raise_for_status()
        ms = [m for m in r.json().get('models', []) if 'generateContent' in m.get('supportedGenerationMethods', [])]
        names = [m['name'].split('/')[-1] for m in ms]
        def ok(n):
            if not n.startswith('gemini-'): return False
            bad = ('tts', 'image', 'embedding', 'vision', 'audio', 'live', 'customtools', 'computer-use', 'robotics', 'thinking-exp', 'learnlm', 'aqa')
            return not any(x in n for x in bad)
        def score(n):
            v = re.findall(r'(\d+(?:\.\d+)?)', n); ver = float(v[0]) if v else 0
            # flash first (free quota), stable before preview, newest first
            return (2 if 'flash' in n and 'lite' not in n else 1 if 'pro' in n else 0, 'preview' not in n and 'exp' not in n, ver)
        names = sorted([n for n in names if ok(n)], key=score, reverse=True)
        _discovered = names[:6]
    except Exception as e:
        log('discover models failed:', e); _discovered = []
    return _discovered

def models():
    first = [m for m in [os.environ.get('GEMINI_MODEL', '').strip()] if m]
    lst = first + list(cfg('gemini_models', []))
    seen = []; [seen.append(m) for m in lst if m not in seen]
    return seen

def generate(prompt, *, search=False, json_mode=False, temperature=0.7, system=None, max_tokens=16384):
    """returns (text, grounding_sources). tries each model, then discovered models."""
    body = {'contents': [{'role': 'user', 'parts': [{'text': prompt}]}], 'generationConfig': {'temperature': temperature, 'maxOutputTokens': max_tokens}}
    if system: body['systemInstruction'] = {'parts': [{'text': system}]}
    if search: body['tools'] = [{'google_search': {}}]
    if json_mode: body['generationConfig']['responseMimeType'] = 'application/json'
    tried = []; last = None
    for pool in (models(), None):
        cand = pool if pool is not None else [m for m in discover() if m not in tried]
        for m in cand:
            tried.append(m)
            for attempt in range(3):
                try:
                    r = requests.post(f'{API}/models/{m}:generateContent', params={'key': _key()}, json=body, timeout=600)
                    if r.status_code == 429:
                        last = f'{m}: 429 kuota'
                        quota_gone = 'exceeded your current quota' in r.text or 'limit: 0' in r.text or 'PerDay' in r.text
                        if quota_gone or attempt >= 1: log(f'{m}: kuota habis / tidak tersedia, pindah model'); break
                        log(f'{m}: rate limit, tunggu 35 detik'); time.sleep(35); continue
                    if r.status_code in (500, 502, 503, 504):
                        last = f'{m}: {r.status_code} {r.text[:200]}'; log('retry', last); time.sleep(15 * (attempt + 1)); continue
                    if r.status_code != 200:
                        last = f'{m}: {r.status_code} {r.text[:300]}'; log('model gagal', last); break
                    j = r.json(); cands = j.get('candidates') or []
                    if not cands: last = f'{m}: kosong {str(j)[:200]}'; log(last); break
                    parts = cands[0].get('content', {}).get('parts', [])
                    text = ''.join(p.get('text', '') for p in parts if not p.get('thought'))
                    if not text.strip(): last = f'{m}: teks kosong'; log(last); break
                    gm = cands[0].get('groundingMetadata') or {}
                    src = [{'title': c.get('web', {}).get('title', ''), 'uri': c.get('web', {}).get('uri', '')} for c in gm.get('groundingChunks', []) if c.get('web')]
                    log(f'gemini ok: {m} ({len(text)} chars, {len(src)} sumber)')
                    return text, src
                except requests.RequestException as e:
                    last = f'{m}: {e}'; log('network', last); time.sleep(10)
    raise SystemExit(f'Semua model Gemini gagal (dicoba: {", ".join(tried)}). Terakhir: {last}. Jika semua 429: kuota harian API key habis / tidak ada kuota gratis; tunggu reset (sekitar 14.00-15.00 WIB) atau aktifkan billing di aistudio.google.com.')

def parse_json(text):
    t = text.strip()
    t = re.sub(r'^```(?:json)?\s*', '', t); t = re.sub(r'\s*```$', '', t)
    try: return json.loads(t)
    except Exception: pass
    a, b = t.find('{'), t.rfind('}')
    if a >= 0 and b > a: return json.loads(t[a:b + 1])
    raise ValueError('bukan JSON')
