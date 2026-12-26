#!/usr/bin/env python3
"""Arsip Bumi: posting video dari GitHub Releases ke TikTok / Instagram / YouTube (skema sama dengan Dimas Narik).

Dipakai oleh .github/workflows/4-upload.yml. Mode antrian (default): ambil episode tertua yang sudah selesai tapi belum
diposting, tunggu sampai jam posting (default 12:00 WIB), posting, lalu catat di episodes/index.json (field "diposting"). Tiap platform hanya jalan kalau secret-nya diisi:
  Telegram : TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
  Zernio   : ZERNIO_API_KEY -> posting publik ke semua akun yang kamu hubungkan di zernio.com (TikTok, Instagram, YouTube...)
             ZERNIO_YT_API_KEY (opsional) -> key akun Zernio lain yang berisi channel YouTube bersama (dipakai juga oleh repo lain)
             ZERNIO_PLATFORMS (variable, opsional) -> batasi platform untuk ZERNIO_API_KEY, mis. tiktok,instagram
             gratis untuk 2 akun; TikTok lewat app Zernio yang sudah lolos audit, jadi langsung publik
  Instagram: IG_USER_ID, IG_ACCESS_TOKEN  (langsung via Meta; dilewati kalau Instagram sudah lewat Zernio)
Contoh: python3 upload.py [--ep 10] [--sekarang] [--ulang] [--tanpa-instagram] [--tanpa-telegram] [--tanpa-zernio] | --cek
"""
import argparse, datetime, json, os, re, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

REPO = os.environ.get('GITHUB_REPOSITORY', 'aragongemini13-collab/arsip-bumi')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, 'episodes', 'index.json')
WIB = datetime.timezone(datetime.timedelta(hours=7))


def log(*a):
    print(*a, flush=True)


def http(url, data=None, headers=None, method=None):
    body = urllib.parse.urlencode(data).encode() if isinstance(data, dict) else data
    req = urllib.request.Request(url, data=body, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'{e.code} {url.split("?")[0]}: {e.read().decode(errors="replace")[:600]}')


def release(tag):
    h = {'Accept': 'application/vnd.github+json'}
    if os.environ.get('GH_TOKEN'):
        h['Authorization'] = 'Bearer ' + os.environ['GH_TOKEN']
    return http(f'https://api.github.com/repos/{REPO}/releases/tags/{tag}', headers=h)


def captions(text):
    """captions.md -> {'tiktok': ..., 'instagram': ..., 'youtube': ...}"""
    out, key = {}, None
    for line in text.splitlines():
        m = re.match(r'##\s+(.*)', line)
        if m:
            t = m.group(1).lower()
            key = 'tiktok' if 'tiktok' in t else 'instagram' if 'instagram' in t else 'youtube' if 'youtube' in t else None
            out.setdefault(key, []) if key else None
        elif key and not line.startswith('# '):
            out[key].append(line)
    return {k: '\n'.join(v).strip() for k, v in out.items() if k}


def download(url, path):
    subprocess.run(['curl', '-sSfL', '--retry', '3', '-o', path, url], check=True)
    return path


def final_url(url):
    """GitHub asset link redirects to a signed storage URL; Instagram fetches more reliably without redirects."""
    r = subprocess.run(['curl', '-sSIL', '-o', '/dev/null', '-w', '%{url_effective}', url], capture_output=True, text=True)
    return r.stdout.strip() or url


# ---------------------------------------------------------------- email notification
def notify(subject, body):
    """email the result: own SMTP (Gmail app password) when set, otherwise a closed GitHub Issue that @mentions the
    repo owner, so GitHub emails it (no setup needed)"""
    user, pw = os.environ.get('SMTP_USER'), os.environ.get('SMTP_PASS')
    if user and pw:
        import smtplib, ssl
        from email.message import EmailMessage
        m = EmailMessage(); m['Subject'] = subject; m['From'] = user; m['To'] = os.environ.get('EMAIL_TO') or user; m.set_content(body)
        try:
            with smtplib.SMTP_SSL(os.environ.get('SMTP_HOST') or 'smtp.gmail.com', int(os.environ.get('SMTP_PORT') or 465), context=ssl.create_default_context(), timeout=60) as s:
                s.login(user, pw); s.send_message(m)
            log('Email terkirim ke', m['To']); return
        except Exception as e:
            log('Email SMTP gagal, pakai notifikasi GitHub:', e)
    tok = os.environ.get('GH_TOKEN')
    if not tok:
        return
    owner = os.environ.get('NOTIFY_GITHUB_USER') or REPO.split('/')[0]
    h = {'Authorization': 'Bearer ' + tok, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json'}
    try:
        iss = http(f'https://api.github.com/repos/{REPO}/issues', data=json.dumps({'title': subject, 'body': f'@{owner}\n\n{body}'}).encode(), headers=h)
        http(iss['url'], data=json.dumps({'state': 'closed', 'state_reason': 'completed'}).encode(), headers=h, method='PATCH')
        log('Notifikasi email lewat GitHub (issue', iss.get('number'), ')')
    except Exception as e:
        log('Notifikasi GitHub gagal:', e)


# ---------------------------------------------------------------- Telegram
def telegram(video, thumb, caps, title, rel_url):
    tok, chat = os.environ.get('TELEGRAM_BOT_TOKEN'), os.environ.get('TELEGRAM_CHAT_ID')
    if not (tok and chat):
        log('Telegram dilewati: secret TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID belum diisi.')
        return False
    api = f'https://api.telegram.org/bot{tok}'
    cap = f"🎬 {title}\n\nCaption TikTok (tinggal salin):\n{caps.get('tiktok', '')}"[:1024]
    cmd = ['curl', '-sS', '--retry', '2', '-F', f'chat_id={chat}', '-F', f'video=@{video}', '--form-string', f'caption={cap}',
           '-F', 'supports_streaming=true']
    if thumb:
        cmd += ['-F', f'thumbnail=@{thumb}']
    r = json.loads(subprocess.run(cmd + [api + '/sendVideo'], capture_output=True, text=True, check=True).stdout or '{}')
    if not r.get('ok'):
        raise RuntimeError(f"Telegram sendVideo gagal: {r.get('description')}")
    rest = [f"<b>{k.upper()}</b>\n<code>{v.replace('&', '&amp;').replace('<', '&lt;')}</code>"
            for k, v in caps.items() if k != 'tiktok' and v]
    if rest:
        http(api + '/sendMessage', {'chat_id': chat, 'parse_mode': 'HTML', 'disable_web_page_preview': 'true',
                                    'text': ('\n\n'.join(rest) + f'\n\nRelease: {rel_url}')[:4000]})
    log('Telegram: video + caption terkirim.')
    return True


# ---------------------------------------------------------------- Zernio (TikTok / Instagram / YouTube, public)
ZAPI = 'https://zernio.com/api/v1'


def zernio_accounts(key):
    """read-only call: also verifies the API key before anything is posted"""
    try:
        r = http(ZAPI + '/accounts', headers={'Authorization': 'Bearer ' + key})
    except RuntimeError as e:
        if str(e).startswith(('401', '403')):
            raise RuntimeError('API key Zernio ditolak (salah / dicabut). Buat key baru di zernio.com lalu ganti secret ZERNIO_API_KEY.')
        raise
    accs = r.get('accounts', r.get('data', r)) if isinstance(r, dict) else r
    return [a for a in (accs or []) if isinstance(a, dict)]


def first_question(caps):
    """question for the pinned/first comment: the first question in the captions, else a channel default"""
    for k in ('tiktok', 'instagram', 'youtube'):
        for m in re.finditer(r'[^.!?\n#]*\?', caps.get(k) or ''):
            q = m.group(0).strip(' -:"')
            if 12 <= len(q) <= 200 and not q.lower().startswith(('judul', 'http')):
                return q + ' 👇'
    return os.environ.get('KOMENTAR_PERTAMA') or 'Kalau kamu ada di sana waktu itu, apa yang kamu lakukan? Tulis di komentar 👇'


def zernio(video_url, caps, title, cover_url=None, key=None, only=None, skip=()):
    """post to every account connected to this Zernio key; only = allowed platforms, skip = platforms handled elsewhere"""
    key = key or os.environ.get('ZERNIO_API_KEY')
    if not key:
        log('Zernio dilewati: secret ZERNIO_API_KEY belum diisi.')
        return {}
    yt = caps.get('youtube', '')
    m = re.match(r'\s*Judul:\s*(.+)', yt)
    yt_title = (m.group(1).strip() if m else title)[:100]
    yt_desc = yt[m.end():].strip() if m else yt
    done = {}
    accs = zernio_accounts(key)
    for a in accs:
        plat, aid = (a.get('platform') or '').lower(), a.get('_id') or a.get('id')
        if not aid or plat not in ('tiktok', 'instagram', 'youtube', 'facebook', 'threads'):
            continue
        if (only and plat not in only) or plat in skip:
            log(f'Zernio: {plat} (@{a.get("username", "")}) dilewati untuk key ini.')
            continue
        cap = {'tiktok': caps.get('tiktok'), 'instagram': caps.get('instagram'), 'youtube': yt_desc}.get(plat) or caps.get('instagram') or caps.get('tiktok', '')
        target = {'platform': plat, 'accountId': aid}
        if plat == 'youtube':
            target['platformSpecificData'] = {'title': yt_title, 'visibility': 'public', 'madeForKids': False}
        body = {'content': cap[:2200], 'mediaItems': [{'type': 'video', 'url': video_url}], 'platforms': [target], 'publishNow': True}
        if plat in ('instagram', 'youtube') and os.environ.get('KOMENTAR_PERTAMA', '') != 'mati':   # first comment = question (pinned on YouTube): gives viewers an easy reason to reply
            body['firstComment'] = first_question(caps)
        if plat == 'tiktok':
            body['tiktokSettings'] = {'privacy_level': os.environ.get('TIKTOK_PRIVACY', 'PUBLIC_TO_EVERYONE'), 'allow_comment': True,
                                      'allow_duet': True, 'allow_stitch': True, 'content_preview_confirmed': True, 'express_consent_given': True}
        if plat == 'tiktok' and cover_url:   # episode thumbnail (1080x1920, same ratio as the video) as TikTok cover
            body['tiktokSettings']['video_cover_image_url'] = cover_url
        if plat == 'instagram' and cover_url:   # Reel cover (must be set at publish time; cannot be changed later)
            target['platformSpecificData'] = {**target.get('platformSpecificData', {}), 'instagramThumbnail': cover_url}
        try:
            try:
                r = http(ZAPI + '/posts', data=json.dumps(body).encode(), headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
            except RuntimeError as e:
                if not cover_url or str(e).startswith(('401', '403')):
                    raise
                log(f'Cover gambar ditolak {plat}, posting tanpa cover kustom:', str(e)[:200])
                if plat == 'tiktok':
                    body['tiktokSettings'].pop('video_cover_image_url', None)
                    body['tiktokSettings']['video_cover_timestamp_ms'] = 1000
                body['mediaItems'][0].pop('thumbnail', None)
                (target.get('platformSpecificData') or {}).pop('instagramThumbnail', None)
                r = http(ZAPI + '/posts', data=json.dumps(body).encode(), headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
            post = r.get('post', r)
            st = ((post.get('platforms') or [{}])[0]).get('status') or post.get('status', 'terkirim')
            url = ((post.get('platforms') or [{}])[0]).get('platformPostUrl', '')
            done[plat] = f'{st} {url}'.strip()
            if plat == 'youtube' and cover_url and post.get('_id'):   # thumbnail set after publishing: a failure here never touches the upload
                try:
                    http(f'{ZAPI}/posts/{post["_id"]}/update-metadata', data=json.dumps({'platform': 'youtube', 'thumbnailUrl': cover_url}).encode(),
                         headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
                    log('YouTube: thumbnail kustom terpasang')
                except Exception as e:
                    log('YouTube: thumbnail kustom belum bisa dipasang (channel perlu verifikasi HP di youtube.com/verify):', str(e)[:160])
            log(f'Zernio {plat} (@{a.get("username", "")}): {done[plat]}')
        except Exception as e:
            done[plat] = 'GAGAL'
            done.setdefault('_errors', []).append(f'Zernio {plat}: {e}')   # keep going: other platforms still get posted
    if not done and not accs:
        log('Zernio: belum ada akun terhubung. Hubungkan TikTok/Instagram/YouTube di dashboard zernio.com.')
    return done


# ---------------------------------------------------------------- Instagram Reels
def instagram(video_url, caption):
    uid, tok = os.environ.get('IG_USER_ID'), os.environ.get('IG_ACCESS_TOKEN')
    if not (uid and tok):
        log('Instagram dilewati: secret IG_USER_ID / IG_ACCESS_TOKEN belum diisi.')
        return None
    # Instagram-Login tokens start with IGAA and use graph.instagram.com; Facebook-Login tokens use graph.facebook.com.
    host = os.environ.get('IG_GRAPH_HOST') or ('graph.instagram.com' if tok.startswith('IG') else 'graph.facebook.com')
    base = f'https://{host}/v23.0'
    c = http(f'{base}/{uid}/media', {'media_type': 'REELS', 'video_url': video_url, 'caption': caption[:2200],
                                     'share_to_feed': 'true', 'access_token': tok})
    cid = c['id']
    log('Instagram: container', cid, '- menunggu video diproses...')
    for _ in range(60):   # up to ~10 min
        time.sleep(10)
        st = http(f'{base}/{cid}?fields=status_code,status&access_token={tok}')
        code = st.get('status_code')
        if code == 'FINISHED':
            break
        if code in ('ERROR', 'EXPIRED'):
            raise RuntimeError(f"Instagram menolak video: {st.get('status')}")
    else:
        raise RuntimeError('Instagram: video belum selesai diproses setelah 10 menit.')
    p = http(f'{base}/{uid}/media_publish', {'creation_id': cid, 'access_token': tok})
    link = ''
    try:
        link = http(f"{base}/{p['id']}?fields=permalink&access_token={tok}").get('permalink', '')
    except Exception:
        pass
    log('Instagram: Reels terbit', p['id'], link)
    return link or p['id']


def load_index():
    return json.load(open(INDEX, encoding='utf-8'))


def save_index(ix):
    json.dump(ix, open(INDEX, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)


def pick(ix, want, again):
    """episode to post: the requested one, otherwise the oldest finished one not posted yet"""
    eps = ix['episodes']
    if want:
        e = eps.get(str(want))
        if not e:
            sys.exit(f'Episode {want} tidak ada di index.json')
        if e.get('diposting') and not again:
            sys.exit(f'Episode {want} sudah diposting ({e["diposting"].get("waktu", "")}). Centang "ulang" kalau memang mau posting lagi.')
        return int(want)
    for k in sorted(eps, key=int):
        e = eps[k]
        if e.get('status') == 'selesai' and not e.get('diposting'):
            return int(k)
    return None


def wait_until(hhmm):
    h, m = (int(x) for x in hhmm.split(':'))
    now = datetime.datetime.now(WIB)
    target = now.replace(hour=h, minute=m, second=0, microsecond=0)
    sec = (target - now).total_seconds()
    if 0 < sec <= 3 * 3600:
        log(f'Menunggu sampai {hhmm} WIB ({int(sec // 60)} menit)...')
        time.sleep(sec)
    elif sec > 3 * 3600:
        log(f'Masih lebih dari 3 jam sebelum {hhmm} WIB, posting sekarang.')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ep', default='', help='nomor episode; kosong = antrian (episode tertua yang belum diposting)')
    ap.add_argument('--jam', default=os.environ.get('JAM_POSTING') or '12:00', help='jam posting WIB (HH:MM)')
    ap.add_argument('--sekarang', action='store_true', help='posting sekarang, tidak menunggu jam posting')
    ap.add_argument('--ulang', action='store_true', help='posting ulang episode yang sudah pernah diposting')
    ap.add_argument('--cek', action='store_true', help='hanya cek API key Zernio + akun yang terhubung, tanpa posting')
    ap.add_argument('--uji-email', action='store_true', help='kirim email notifikasi uji, tanpa posting')
    ap.add_argument('--tanpa-telegram', action='store_true')
    ap.add_argument('--tanpa-instagram', action='store_true')
    ap.add_argument('--tanpa-zernio', action='store_true')
    a = ap.parse_args()
    if a.uji_email:
        notify('Uji notifikasi email Arsip Bumi', 'Kalau email ini masuk, notifikasi "sudah tayang" dan "upload gagal" juga akan masuk ke alamat ini.')
        return
    if a.cek:
        keys = [(n, os.environ.get(n)) for n in ('ZERNIO_API_KEY', 'ZERNIO_YT_API_KEY') if os.environ.get(n)]
        if not keys:
            sys.exit('Secret ZERNIO_API_KEY / ZERNIO_YT_API_KEY belum diisi.')
        for name, key in keys:
            accs = zernio_accounts(key)
            log(f'{name}:')
            for x in accs:
                log(f"- {x.get('platform')}: @{x.get('username') or x.get('displayName', '')} (id {x.get('_id') or x.get('id')})")
            log(f'  OK, {len(accs)} akun terhubung.' if accs else '  key OK, tapi belum ada akun terhubung di dashboard Zernio.')
        return
    have_tg = bool(os.environ.get('TELEGRAM_BOT_TOKEN') and os.environ.get('TELEGRAM_CHAT_ID')) and not a.tanpa_telegram
    have_zr = bool(os.environ.get('ZERNIO_API_KEY') or os.environ.get('ZERNIO_YT_API_KEY')) and not a.tanpa_zernio
    have_ig = bool(os.environ.get('IG_USER_ID') and os.environ.get('IG_ACCESS_TOKEN')) and not a.tanpa_instagram
    if not (have_tg or have_zr or have_ig):
        log('Belum ada tujuan posting: isi secret ZERNIO_API_KEY (TikTok/IG/YouTube), dan/atau TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID, dan/atau IG_USER_ID + IG_ACCESS_TOKEN. Tidak ada yang diposting.')
        return

    ix = load_index()
    if not a.ep.strip() and not a.ulang:   # scheduled retries: once today's episode is out, later runs do nothing (1 post per day)
        today = time.strftime('%Y-%m-%d', time.gmtime(time.time() + 7 * 3600))
        if any(str((v.get('diposting') or {}).get('waktu', '')).startswith(today) for v in ix['episodes'].values()):
            log(f'Episode hari ini ({today}) sudah tayang: tidak ada yang diposting lagi.')
            return
    n = pick(ix, a.ep.strip(), a.ulang)
    if n is None:
        log('Antrian kosong: tidak ada episode selesai yang belum diposting.')
        return
    tag = f'ep{n:03d}'
    rel = release(tag)
    assets = {x['name']: x['browser_download_url'] for x in rel.get('assets', [])}
    mp4 = next((x for x in assets if x.endswith('.mp4')), None)
    if not mp4:
        sys.exit(f'Release {tag} tidak punya video .mp4')
    thumb_name = next((x for x in assets if x.endswith('_thumbnail.png')), None)
    cap_text = ''
    if 'captions.md' in assets:
        cap_text = open(download(assets['captions.md'], '/tmp/captions.md'), encoding='utf-8').read()
    caps = captions(cap_text or rel.get('body', ''))
    log('Episode', n, '|', rel.get('name'), '| video:', mp4)
    if not a.sekarang:
        wait_until(a.jam)

    errors, posted = [], {}
    if have_tg:
        try:
            video = download(assets[mp4], '/tmp/' + mp4)
            thumb = download(assets[thumb_name], '/tmp/thumb.png') if thumb_name else None
            telegram(video, thumb, caps, rel.get('name', tag), rel.get('html_url', ''))
            posted['telegram'] = 'terkirim'
        except Exception as e:
            errors.append(f'Telegram: {e}')
    yt_key = os.environ.get('ZERNIO_YT_API_KEY')   # shared YouTube channel connected in its own Zernio account
    only = {p.strip().lower() for p in (os.environ.get('ZERNIO_PLATFORMS') or '').split(',') if p.strip()} or None
    cover = assets.get(thumb_name) if thumb_name else None
    if have_zr and os.environ.get('ZERNIO_API_KEY'):
        try:
            zr = zernio(assets[mp4], caps, rel.get('name', tag), cover, only=only, skip=('youtube',) if yt_key else ())
            errors += zr.pop('_errors', [])
            posted.update(zr)
        except Exception as e:
            errors.append(str(e))
    if have_zr and yt_key:
        try:
            zr = zernio(assets[mp4], caps, rel.get('name', tag), cover, key=yt_key, only={'youtube'})
            errors += [x.replace('Zernio', 'Zernio (key YouTube)') for x in zr.pop('_errors', [])]
            posted.update(zr)
        except Exception as e:
            errors.append(f'Zernio (key YouTube): {e}')
    if have_ig and 'instagram' not in posted:
        try:
            posted['instagram'] = instagram(final_url(assets[mp4]), caps.get('instagram') or caps.get('tiktok', ''))
        except Exception as e:
            errors.append(f'Instagram: {e}')
    ok = {k: v for k, v in posted.items() if v and v != 'GAGAL'}
    if ok and have_tg:
        try:
            http(f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/sendMessage",
                 {'chat_id': os.environ['TELEGRAM_CHAT_ID'], 'text': f'✅ Arsip Bumi Ep.{n:02d} diposting:\n' + '\n'.join(f'{k}: {v}' for k, v in ok.items() if k != 'telegram')})
        except Exception:
            pass
    if ok:   # at least one destination worked -> the episode leaves the queue (failed platforms are listed for a manual retry)
        ix = load_index()
        ix['episodes'][str(n)]['diposting'] = {'waktu': datetime.datetime.now(WIB).strftime('%Y-%m-%d %H:%M WIB'), 'platform': ok,
                                               **({'gagal': errors} if errors else {})}
        save_index(ix)
        log('Dicatat di index.json: episode', n, 'sudah diposting.')
        lines = [f'- {k}: {v}' for k, v in ok.items()] + [f'- GAGAL {e}' for e in errors]
        notify(f'✅ Arsip Bumi Ep.{n:02d} sudah tayang', f"{rel.get('name', tag)}\n\n" + '\n'.join(lines) + f"\n\nRelease: {rel.get('html_url', '')}")

    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary:
        with open(summary, 'a') as f:
            f.write(f"### Upload Ep.{n:02d}\n" + '\n'.join(f'- ✅ {k}: {v}' for k, v in ok.items()) + '\n' + '\n'.join('- ❌ ' + e for e in errors) + '\n')
    if errors:
        for e in errors:
            log('GAGAL', e)
        sys.exit(1)


if __name__ == '__main__':
    main()
