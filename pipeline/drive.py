"""Google Drive (REST v3). Auth: OAuth refresh token (recommended, uses your own Drive quota)
or a service account (needs a Shared Drive, or a folder shared with it, for uploads)."""
import json, os, time, mimetypes, requests
from common import log

API = 'https://www.googleapis.com/drive/v3'
UP = 'https://www.googleapis.com/upload/drive/v3'
_tok = {'v': None, 'exp': 0}
COMMON = {'supportsAllDrives': 'true'}

def enabled():
    return bool(os.environ.get('GDRIVE_REFRESH_TOKEN') or os.environ.get('GDRIVE_SERVICE_ACCOUNT'))

def token():
    if _tok['v'] and time.time() < _tok['exp'] - 60: return _tok['v']
    if os.environ.get('GDRIVE_REFRESH_TOKEN'):
        r = requests.post('https://oauth2.googleapis.com/token', data={'client_id': os.environ['GDRIVE_CLIENT_ID'], 'client_secret': os.environ['GDRIVE_CLIENT_SECRET'], 'refresh_token': os.environ['GDRIVE_REFRESH_TOKEN'], 'grant_type': 'refresh_token'}, timeout=60)
        if r.status_code != 200: raise SystemExit(f'Drive OAuth gagal: {r.text[:300]}')
        j = r.json(); _tok['v'] = j['access_token']; _tok['exp'] = time.time() + j.get('expires_in', 3000)
    else:
        from google.oauth2 import service_account
        from google.auth.transport.requests import Request
        info = json.loads(os.environ['GDRIVE_SERVICE_ACCOUNT'])
        c = service_account.Credentials.from_service_account_info(info, scopes=['https://www.googleapis.com/auth/drive'])
        c.refresh(Request()); _tok['v'] = c.token; _tok['exp'] = time.time() + 3000
    return _tok['v']

def H(): return {'Authorization': f'Bearer {token()}'}
def _q(s): return s.replace("\\", "\\\\").replace("'", "\\'")

def list_files(folder_id, q_extra=''):
    out, page = [], None
    while True:
        p = {'q': f"'{folder_id}' in parents and trashed = false{q_extra}", 'fields': 'nextPageToken, files(id,name,mimeType,size,modifiedTime)', 'pageSize': 200, 'includeItemsFromAllDrives': 'true', **COMMON}
        if page: p['pageToken'] = page
        r = requests.get(f'{API}/files', headers=H(), params=p, timeout=60); r.raise_for_status(); j = r.json()
        out += j.get('files', []); page = j.get('nextPageToken')
        if not page: return out

def folder(name, parent):
    hits = [f for f in list_files(parent, " and mimeType = 'application/vnd.google-apps.folder'") if f['name'] == name]
    if hits: return hits[0]['id']
    r = requests.post(f'{API}/files', headers=H(), params=COMMON, json={'name': name, 'mimeType': 'application/vnd.google-apps.folder', 'parents': [parent]}, timeout=60); r.raise_for_status()
    log('folder Drive dibuat:', name); return r.json()['id']

def find_folder_by_prefix(prefix, parent):
    for f in list_files(parent, " and mimeType = 'application/vnd.google-apps.folder'"):
        if f['name'].startswith(prefix): return f['id']
    return None

def upload(path, parent, name=None, mime=None):
    name = name or os.path.basename(path); mime = mime or mimetypes.guess_type(path)[0] or 'application/octet-stream'
    existing = [f for f in list_files(parent) if f['name'] == name]
    size = os.path.getsize(path)
    meta = {'name': name} if existing else {'name': name, 'parents': [parent]}
    url = f"{UP}/files/{existing[0]['id']}" if existing else f'{UP}/files'
    method = 'PATCH' if existing else 'POST'
    r = requests.request(method, url, headers={**H(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': str(size), 'Content-Type': 'application/json; charset=UTF-8'}, params={'uploadType': 'resumable', **COMMON}, data=json.dumps(meta), timeout=60)
    r.raise_for_status(); loc = r.headers['Location']
    with open(path, 'rb') as f:
        r2 = requests.put(loc, headers={'Content-Length': str(size), 'Content-Type': mime}, data=f, timeout=1800)
    r2.raise_for_status(); fid = r2.json()['id']
    log('upload Drive:', name, f'({size // 1024} KB)'); return fid

def download(file_id, path):
    with requests.get(f'{API}/files/{file_id}', headers=H(), params={'alt': 'media', **COMMON}, stream=True, timeout=600) as r:
        r.raise_for_status()
        with open(path, 'wb') as f:
            for ch in r.iter_content(1 << 20): f.write(ch)
    return path

def root():
    """root folder: GDRIVE_FOLDER_ID secret, else 'Arsip Bumi' in My Drive"""
    fid = os.environ.get('GDRIVE_FOLDER_ID', '').strip()
    if fid: return fid
    return folder('Arsip Bumi', 'root')

def link(fid): return f'https://drive.google.com/drive/folders/{fid}'
