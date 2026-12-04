"""Dipakai commit.sh kalau rebase bentrok: ambil versi terbaru dari origin, lalu terapkan ulang
perubahan kita. index.json digabung per episode (episode yang kita ubah menimpa versi origin)."""
import json, os, subprocess, sys
def g(*a, ok=False):
    r = subprocess.run(['git', *a], capture_output=True, text=True)
    if r.returncode and not ok: sys.exit(r.stderr)
    return r.stdout
IX = 'episodes/index.json'
base = g('merge-base', 'HEAD', 'origin/main').strip()
msg = g('log', '-1', '--format=%B')
changed = [f for f in g('diff', '--name-only', base, 'HEAD').split('\n') if f]
exists = {f: subprocess.run(['git', 'cat-file', '-e', f'HEAD:{f}'], capture_output=True).returncode == 0 for f in changed}
ours = {f: g('show', f'HEAD:{f}', ok=True) for f in changed}
def js(ref):
    t = g('show', f'{ref}:{IX}', ok=True); return json.loads(t) if t.strip() else {'episodes': {}}
b, o = js(base), js('HEAD')
g('reset', '-q', '--hard', 'origin/main')
t = json.load(open(IX))
for k, v in o['episodes'].items():
    if b['episodes'].get(k) != v: t['episodes'][k] = v
for k, v in o.items():
    if k != 'episodes' and b.get(k) != v: t[k] = v
for f, c in ours.items():
    if f == IX: continue
    if not exists[f]:
        if os.path.exists(f): os.remove(f)
        continue
    os.makedirs(os.path.dirname(f) or '.', exist_ok=True); open(f, 'w').write(c)
json.dump(t, open(IX, 'w'), indent=1, ensure_ascii=False)
g('add', '-A', 'episodes/'); g('commit', '-q', '-m', msg.strip() or 'update episodes')
print('digabung ulang di atas origin/main:', ', '.join(changed))
