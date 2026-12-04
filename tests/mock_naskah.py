"""Run pipeline/naskah.py with a fake Gemini (offline test of validation + file output)."""
import json, os, sys, runpy
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
import gemini
ep = json.load(open(os.path.join(ROOT, 'tests', 'ep04_ba9.json')))
texts = {}
for l in open(os.path.join(ROOT, 'tests', 'ep04_shots.txt')):
    if '|' in l: k, v = l.split('|', 1); texts[k.strip()] = v.strip()
for s in ep['shots']: s['text'] = texts[s['key']]
ep['captions'] = {'tiktok': 'tt #arsipbumi', 'instagram': 'ig', 'youtube_title': 'yt #shorts', 'youtube_description': 'desc'}
ep['thumbnail'] = {'shot': 'hook', 'title': 'EMPAT MESIN|MATI DI ATAS|PULAU JAWA', 'hl': 1, 'sub': 'Galunggung · 1982'}
ep['facts'] = [{'claim': '24 Juni 1982', 'sources': ['https://a', 'https://b']}]
calls = []
def fake(prompt, search=False, json_mode=False, **kw):
    calls.append((search, json_mode, len(prompt)))
    if json_mode: return json.dumps(ep), []
    if 'Periksa fakta' in prompt: return '{"ok": false, "issues": [{"key": "luncur", "problem": "contoh", "fixed_text": "Jumbo jet itu berubah jadi pesawat layang, meluncur dalam sunyi selama belasan menit."}]}', [{'title': 'X', 'uri': 'https://x'}]
    return 'TOPIK: uji\ncatatan riset', [{'title': 'Wiki', 'uri': 'https://wiki'}]
gemini.generate = fake
sys.argv = ['naskah.py', '--ep', '98', '--topic', 'Uji BA9', '--force']
runpy.run_path(os.path.join(ROOT, 'pipeline', 'naskah.py'), run_name='__main__')
print('calls', calls)
