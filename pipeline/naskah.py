#!/usr/bin/env python3
"""TAHAP 1: riset + naskah + rencana adegan (Gemini), simpan ke episodes/epNNN dan Drive.
usage: python3 pipeline/naskah.py [--ep N] [--topic "..."] [--force]"""
import argparse, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, EPDIR, cfg, log, ep_path, load_index, save_index, set_status, safe_name, gh_output, gh, gh_available, repo_url
import gemini, drive
from prompts import research_prompt, compose_prompt, factcheck_prompt
from validate import clean_episode, words

ap = argparse.ArgumentParser(); ap.add_argument('--ep', type=int); ap.add_argument('--topic', default=''); ap.add_argument('--force', action='store_true')
a = ap.parse_args()
if not a.topic: a.topic = os.environ.get('IN_TOPIC', '') or ''
if not a.ep and (os.environ.get('IN_EP') or '').strip().isdigit(): a.ep = int(os.environ['IN_EP'])
if not a.force and os.environ.get('IN_FORCE') == 'true': a.force = True
ix = load_index(); eps = ix['episodes']
waiting = [k for k, v in eps.items() if v.get('status') in ('menunggu_suara', 'siap_video') or (v.get('status') == 'selesai' and not v.get('diposting'))]   # video jadi tapi belum tayang juga dihitung stok: topik tetap segar (mesin ide) dan antrean tidak menumpuk
if not a.force and not a.ep and len(waiting) >= int(cfg('scripts_ahead', 2)):
    log(f'Sudah ada {len(waiting)} episode menunggu tayang ({", ".join(waiting)}); tidak membuat baru.'); gh_output(made='false'); sys.exit(0)
n = a.ep or max([int(k) for k, v in eps.items() if v.get('status') != 'duplikat'] + [int(cfg('first_episode', 5)) - 1]) + 1
if str(n) in eps and not a.ep: n = max(int(k) for k in eps) + 1  # jangan menimpa folder lama
topics_used = [v.get('topic', '') for v in eps.values() if v.get('topic')]
used = topics_used + [v.get('title', '') for v in eps.values() if v.get('title')]
GENERIC = set('letusan gunung gempa tsunami bencana danau pulau banjir kisah tragedi kapal kota desa hujan abu tahun yang dan dari di ke the of jawa sumatra sumatera kalimantan sulawesi papua indonesia nusantara puncak barat timur utara selatan tengah'.split())
def key(s):
    """Nama penting (Krakatau, Simeulue, ...) dan tahun dari sebuah topik/judul."""
    toks = re.findall(r"[A-Za-z\u00C0-\u024F]+|\d{3,4}", s)
    years = {t for t in toks if t.isdigit()}
    names = {t.lower() for t in toks if not t.isdigit() and len(t) > 3 and t.lower() not in GENERIC and t[0].isupper()}
    return names, years
def is_dup(t):
    """Sama dengan episode lama bila berbagi nama penting DAN (tahun sama ATAU salah satu tanpa tahun)."""
    n1, y1 = key(t)
    norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())[:30]
    for u in used:
        if norm(u) and norm(u) == norm(t): return u
    for u in topics_used:
        n2, y2 = key(u)
        if n1 & n2 and (y1 & y2 or not y1 or not y2): return u
    return None
topic = a.topic.strip()
if topic and not a.force and is_dup(topic):
    log(f'Topik "{topic}" sudah pernah dibuat ({is_dup(topic)}). Pakai --force / centang force kalau memang mau diulang.'); gh_output(made='false'); sys.exit(1)
TREN_LAPORAN = ''
if not topic and os.environ.get('TREN', 'aktif') != 'mati':   # mesin ide: peringatan, tren, berita, performa channel -> topik paling berpeluang ramai
    try:
        import tren
        antre = [l.strip() for l in open(os.path.join(ROOT, 'config', 'topics.txt'), encoding='utf-8') if l.strip() and not l.startswith('#') and not is_dup(l.strip())]
        sig = tren.collect()
        ideas = tren.ask(sig, used, extra='ANTREAN TOPIK yang sudah disiapkan (boleh dipilih kalau memang paling cocok hari ini): ' + '; '.join(antre[:40]))
        TREN_LAPORAN = tren.report(sig, ideas); log('Mesin ide:\n' + TREN_LAPORAN)
        for d in ideas:
            t = (d.get('topik') or '').strip()
            if t and not is_dup(t) and tren.skor(d) >= 6: topic = t; log(f'Topik dari mesin ide: {topic} ({d.get("alasan", "")})'); break
    except Exception as e:
        log('Mesin ide dilewati:', e)
if not topic:
    for line in open(os.path.join(ROOT, 'config', 'topics.txt'), encoding='utf-8'):
        line = line.strip()
        if not line or line.startswith('#'): continue
        d = is_dup(line)
        if d: log(f'Lewati topik "{line}" (sudah ada: {d})'); continue
        topic = line; break
log(f'Episode {n}: topik = {topic or "(Gemini memilih)"}')

WIKI = []   # Wikipedia pages used when Google Search is out of quota
def grounded(prompt, stage, **kw):
    """Gemini with Google Search; if no model can search (free-tier quota), answer from Wikipedia extracts instead.
    Without any source at all the script is NOT written (facts would be unreliable)."""
    if not WIKI:   # once search is known to be out of quota in this run, go straight to Wikipedia
        try:
            return gemini.generate(prompt, search=True, **kw)
        except gemini.SearchUnavailable as e:
            log(f'{e}. {stage}: pakai Wikipedia sebagai sumber.')
    if not WIKI:
        import wiki
        WIKI.extend(wiki.research(topic or (used[-1] if used else 'sejarah bencana Indonesia')))
        log('Wikipedia:', ', '.join(u for _, u, _ in WIKI) or '(tidak ada)')
    if not WIKI and os.environ.get('ALLOW_NOSEARCH') != 'true':
        print(f"::warning::Google Search habis dan Wikipedia tidak memberi sumber saat {stage}. Naskah TIDAK dibuat; dicoba lagi di jadwal berikutnya.")
        gh_output(made='false'); sys.exit(0)
    import wiki
    extra = ('\n\nGoogle Search tidak tersedia. Gunakan HANYA fakta yang tertulis di SUMBER berikut (Wikipedia). '
             'Fakta/angka yang tidak ada di sumber jangan dipakai.\n\n' + wiki.as_prompt(WIKI)) if WIKI else ''
    txt, _ = gemini.generate(prompt + extra, search=False, **kw)
    return txt, [{'title': t, 'uri': u} for t, u, _ in WIKI]
# 1) research with Google Search grounding (fallback: Wikipedia)
research, gsrc = grounded(research_prompt(topic, used), 'riset', temperature=0.4)
if not topic:
    m = re.search(r'TOPIK:\s*(.+)', research); topic = (m.group(1).strip() if m else 'Kisah nyata Arsip Bumi')[:150]
    if is_dup(topic): raise SystemExit(f'Gemini memilih topik yang sudah ada ({is_dup(topic)}). Jalankan ulang atau tambah topik baru di config/topics.txt.')
# 2) compose episode json (retry with feedback)
ep, problems, fb = None, [], ''
for attempt in range(3):
    txt, _ = gemini.generate(compose_prompt(n, topic, research, fb), json_mode=True, temperature=0.8)
    try: raw = gemini.parse_json(txt)
    except Exception as e: fb = f'JSON tidak valid: {e}'; log(fb); continue
    try: ep, problems = clean_episode(raw, n)
    except Exception as e: fb = f'struktur salah: {e}'; log(fb); continue
    if not problems: break
    fb = '\n'.join(problems); log('masalah naskah:', fb)
if ep is None: raise SystemExit('Gagal membuat naskah valid')
ep['topic'] = topic
# 3) fact check with search; apply corrected sentences
fc_notes = []; fixed = set()
try:
    fc_txt, fc_src = grounded(factcheck_prompt(ep), 'cek fakta', temperature=0.1)
    fc = gemini.parse_json(fc_txt)
    for it in (fc.get('issues') or [])[:6]:
        s = next((x for x in ep['shots'] if x['key'] == it.get('key')), None)
        fx = str(it.get('fixed_text') or '').strip()
        fc_notes.append(f"- [{it.get('key')}] {it.get('problem')}" + (f" → diganti: {fx}" if fx else ''))
        okfix = fx and not re.search(r'\d', fx) and not re.match(r'^\s*(label|papan|teks|sign)\s*:', fx, re.I) and len(words(fx)) >= max(5, 0.5 * len(words(s['text'])) if s else 5)
        if s and okfix and s['key'] not in fixed:
            fixed.add(s['key'])
            nw = len(words(fx)); s['text'] = fx
            for e in s['events'] + s['signs']: e['at'] = min(e['at'], nw)
    gsrc += fc_src
except Exception as e: fc_notes.append(f'- cek fakta otomatis gagal: {e}')
ep, problems = clean_episode(ep, n)

# ---------------------------------------------------------------- write files
d = ep_path(n); os.makedirs(d, exist_ok=True)
json.dump(ep, open(os.path.join(d, 'episode.json'), 'w'), indent=1, ensure_ascii=False)
open(os.path.join(d, 'SHOTS.txt'), 'w').write('\n'.join(f"{s['key']} | {s['text']}" for s in ep['shots']) + '\n')
open(os.path.join(d, 'Naskah_ElevenLabs.txt'), 'w').write('\n\n'.join(s['text'] for s in ep['shots']) + '\n')
total = sum(len(words(s['text'])) for s in ep['shots'])
md = [f"# Ep.{n:02d}: {ep['title']}", '', f"Topik: {topic}  ", f"Jumlah kata: {total} (±{round(total / cfg('wpm', 150) * 60)} detik)", '', '| # | Narasi | Adegan |', '|---|---|---|']
for i, s in enumerate(ep['shots'], 1): md.append(f"| {i} | {s['text']} | {s['scene']} ({', '.join(str(v) for v in s['params'].values() if isinstance(v, str))}) |")
md += ['', '## Fakta & sumber']
for f in ep.get('facts', []):
    md.append(f"- {f.get('claim', '')} — {', '.join(f.get('sources', []))}" if isinstance(f, dict) else f'- {f}')
md += ['', '## Sengaja tidak dipakai'] + [f'- {x}' for x in ep.get('omitted', [])]
md += ['', '## Cek fakta otomatis'] + (fc_notes or ['- tidak ada masalah ditemukan'])
if WIKI: md += ['', '## Catatan sumber', '- Kuota Google Search habis, jadi riset & cek fakta memakai artikel Wikipedia berikut. Tetap cek angka penting sebelum merekam suara.']
elif gemini.NOSEARCH: md += ['', '## PERHATIAN', f'- Riset/cek fakta dibuat TANPA pencarian web (model: {", ".join(sorted(gemini.NOSEARCH))}). Periksa fakta & angka secara manual sebelum merekam suara.']
if problems: md += ['', '## Catatan validasi'] + [f'- {p}' for p in problems]
md += ['', '## Sumber (Wikipedia)' if WIKI else '## Sumber (dari pencarian Google)'] + [f"- [{s['title'] or s['uri']}]({s['uri']})" for s in {x['uri']: x for x in gsrc}.values()][:25]
if TREN_LAPORAN: md += ['', '## Mesin ide (kenapa topik ini dipilih)', '```', TREN_LAPORAN, '```']
open(os.path.join(d, 'script.md'), 'w').write('\n'.join(md) + '\n')
c = ep['captions']
open(os.path.join(d, 'captions.md'), 'w').write(f"# Caption Ep.{n:02d}: {ep['title']}\n\n## TikTok\n{c['tiktok']}\n\n## Instagram Reels\n{c['instagram']}\n\n## YouTube Shorts\nJudul: {c['youtube_title']}\n\n{c['youtube_description']}\n")
mode = os.environ.get('VOICE_MODE') or cfg('voice_mode', 'drive')
st = 'siap_video' if mode == 'tts' else 'menunggu_suara'
info = {'status': st, 'title': ep['title'], 'topic': topic, 'words': total, 'voice_mode': mode}
if drive.enabled():
    fid = drive.folder(f"Ep{n:03d} - {safe_name(ep['title'])}", drive.root())
    for f in ('Naskah_ElevenLabs.txt', 'script.md', 'captions.md'): drive.upload(os.path.join(d, f), fid)
    info['drive_folder'] = fid; log('Folder Drive:', drive.link(fid))
# GitHub Issue = notifikasi naskah siap (email / aplikasi GitHub)
if gh_available():
    folder = f"episodes/ep{n:03d}"
    how = ('Upload MP3 ElevenLabs ke folder Google Drive episode ini.' if info.get('drive_folder') else
           f"Upload MP3 ke repo: buka {repo_url()}/upload/main/{folder} lalu tarik file MP3-nya, klik Commit changes. Video dibuat otomatis.")
    if mode == 'tts': how = 'Mode TTS aktif: video dibuat otomatis tanpa perlu upload suara.'
    body = f"""## Naskah Ep.{n:02d} siap: {ep['title']}

**Langkah berikutnya:** {how}

### Teks untuk ElevenLabs (salin semua)
```
{chr(10).join(s['text'] for s in ep['shots'])}
```

{total} kata, {len(ep['shots'])} shot. Fakta, sumber, dan hasil cek fakta: [{folder}/script.md]({repo_url()}/blob/main/{folder}/script.md)
Caption: [{folder}/captions.md]({repo_url()}/blob/main/{folder}/captions.md)
"""
    url = gh('issue', 'create', '--title', f"Ep.{n:02d}: {ep['title']} (naskah siap)", '--body', body)
    if url: info['issue'] = url; log('Issue:', url)
set_status(n, **info)
log(f'SELESAI tahap naskah Ep.{n}: {ep["title"]} ({total} kata, {len(ep["shots"])} shot) → status {st}')
gh_output(made='true', ep=str(n), status=st)
