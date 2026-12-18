"""Sample of the cloned voice: TTS of the first shots of an episode, re-voiced with OpenVoice into voice/referensi.*
(or, if there is none yet, into a demo reference made with another edge-tts voice). Output: out/uji_suara/*.mp3"""
import argparse, json, os, subprocess
from common import ROOT, log, ep_path
import tts, clone_voice

ap = argparse.ArgumentParser(); ap.add_argument('--ep', type=int, default=0); a = ap.parse_args()
ix = json.load(open(os.path.join(ROOT, 'episodes', 'index.json')))['episodes']
n = a.ep or max(int(k) for k, v in ix.items() if v.get('status') != 'duplikat')
ep = json.load(open(ep_path(n, 'episode.json')))
text = '\n\n'.join(s['text'] for s in ep['shots'][:3])
out = os.path.join(ROOT, 'out', 'uji_suara'); os.makedirs(out, exist_ok=True)
base = tts.edge(text, os.path.join(out, '1_tts_biasa.mp3'))
ref = clone_voice.reference()
if not ref:
    log('belum ada suara aktif (voice/voices.json) atau voice/referensi.*: pakai suara contoh (edge-tts id-ID-GadisNeural) sebagai referensi DEMO')
    ref = os.path.join(out, '0_referensi_demo.mp3')
    subprocess.run(['edge-tts', '--voice', 'id-ID-GadisNeural', '--text', 'Halo, ini contoh suara referensi untuk menguji kloning suara Arsip Bumi. Rekam suaramu sendiri sekitar dua puluh sampai tiga puluh detik.', '--write-media', ref], check=True)
wav = clone_voice.clone(base, os.path.join(out, '2_suara_klon.wav'), ref)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-b:a', '160k', os.path.join(out, '2_suara_klon.mp3')], check=True)
os.remove(wav)
log('sampel siap di', out, os.listdir(out))
