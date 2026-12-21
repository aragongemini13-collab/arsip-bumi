"""Set the episode thumbnail as the custom YouTube thumbnail on videos already published through Zernio (shared
YouTube channel: covers Arsip Bumi AND Dimas Narik). The video URL of each Zernio post points at a GitHub release
asset; the thumbnail is the *_thumbnail.png in the same release. Instagram covers cannot be changed after publishing."""
import json, os, re, sys, time, urllib.request, urllib.error

Z = 'https://zernio.com/api/v1'
KEY = os.environ.get('ZERNIO_YT_API_KEY') or os.environ.get('ZERNIO_API_KEY')
GH = os.environ.get('GITHUB_TOKEN')

def req(url, body=None, key=None, gh=False):
    h = {'Content-Type': 'application/json'}
    if key: h['Authorization'] = 'Bearer ' + key
    if gh and GH: h['Authorization'] = 'Bearer ' + GH
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=h), timeout=90) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:300]
            if e.code == 429: time.sleep(31); continue
            raise RuntimeError(f'{e.code} {msg}')
    raise RuntimeError('429 terus')

if not KEY: sys.exit('secret ZERNIO_YT_API_KEY belum diisi')
posts, page = [], 1
while True:
    d = req(f'{Z}/posts?platform=youtube&status=published&limit=100&page={page}', key=KEY)
    posts += d.get('posts') or []
    pg = d.get('pagination') or {}
    if page >= (pg.get('pages') or 1): break
    page += 1
print(f'{len(posts)} video YouTube dari Zernio')
cache, ok, skip, fail = {}, 0, 0, 0
for p in posts:
    vids = [m.get('url', '') for m in p.get('mediaItems') or [] if m.get('type') == 'video']
    m = re.match(r'https://github\.com/([^/]+/[^/]+)/releases/download/([^/]+)/', vids[0] if vids else '')
    title = (p.get('content') or '')[:50].replace('\n', ' ')
    if not m: print('  lewati (bukan dari rilis GitHub):', title); skip += 1; continue
    repo, tag = m.groups()
    if (repo, tag) not in cache:
        try: cache[(repo, tag)] = req(f'https://api.github.com/repos/{repo}/releases/tags/{tag}', gh=True)
        except Exception as e: cache[(repo, tag)] = {}; print('  rilis tidak ditemukan:', repo, tag, e)
    th = next((a['browser_download_url'] for a in cache[(repo, tag)].get('assets') or [] if a['name'].endswith('_thumbnail.png')), None)
    if not th: print('  lewati (rilis tanpa thumbnail):', repo, tag); skip += 1; continue
    try:
        r = req(f'{Z}/posts/{p["_id"]}/update-metadata', {'platform': 'youtube', 'thumbnailUrl': th}, key=KEY)
        print(f'  OK {tag:14} {title}  {r.get("updatedFields", "")}'); ok += 1
    except Exception as e:
        print(f'  GAGAL {tag:14} {title}: {e}'); fail += 1
    time.sleep(1.5)
print(f'selesai: {ok} berhasil, {fail} gagal, {skip} dilewati')
if fail and not ok: sys.exit(1)
