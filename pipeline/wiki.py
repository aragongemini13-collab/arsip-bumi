"""Wikipedia as a research source when Google Search grounding is out of quota (free tier).
Returns plain-text extracts + URLs from id.wikipedia.org and en.wikipedia.org."""
import re, requests
from common import log

UA = {'User-Agent': 'ArsipBumiBot/1.0 (https://github.com/aragongemini13-collab/arsip-bumi; educational shorts)'}


def _api(lang, **p):
    p.update(format='json', utf8=1)
    r = requests.get(f'https://{lang}.wikipedia.org/w/api.php', params=p, headers=UA, timeout=30)
    r.raise_for_status(); return r.json()


def _queries(topic):
    q = [topic]
    names = re.findall(r'\b[A-Z][a-zA-Z\u00C0-\u024F-]{2,}\b', topic); years = re.findall(r'\b\d{3,4}\b', topic)
    if names: q.append(' '.join(names[:3] + years[:1]))
    return q


def research(topic, max_pages=4, per_page=9000):
    """[(title, url, text)] for the best-matching pages, Indonesian first, then English"""
    out, seen = [], set()
    for lang in ('id', 'en'):
        for q in _queries(topic):
            try:
                hits = _api(lang, action='query', list='search', srsearch=q, srlimit=2).get('query', {}).get('search', [])
            except Exception as e:
                log(f'wikipedia {lang} gagal: {e}'); hits = []
            for h in hits:
                t = h['title']
                if (lang, t) in seen: continue
                seen.add((lang, t))
                try:
                    pages = _api(lang, action='query', prop='extracts', explaintext=1, redirects=1, titles=t).get('query', {}).get('pages', {})
                    txt = next(iter(pages.values())).get('extract', '') if pages else ''
                except Exception as e:
                    log(f'wikipedia {lang} {t}: {e}'); continue
                txt = re.split(r'\n==+ ?(Referensi|Rujukan|Pranala luar|Lihat pula|References|See also|External links|Further reading|Notes)', txt)[0]
                if len(txt) < 400: continue
                url = f'https://{lang}.wikipedia.org/wiki/' + t.replace(' ', '_')
                out.append((t, url, txt[:per_page]))
                if len(out) >= max_pages: return out
    return out


def as_prompt(pages):
    return '\n\n'.join(f'=== SUMBER: {t} ({u}) ===\n{x}' for t, u, x in pages)
