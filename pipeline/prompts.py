"""Prompts for Gemini (Indonesian). Built from engine/src/catalog.json so new scenes are picked up automatically."""
import json
from common import CATALOG, cfg

STYLE = """Channel "Arsip Bumi" (@arsipbumi.id): video vertikal ±40 detik (pendek = ditonton sampai habis) tentang KISAH NYATA sejarah, bencana alam, dan sains bumi, bahasa Indonesia santai tapi faktual, untuk TikTok, Instagram Reels, YouTube Shorts.
Rumus cerita: kejadian aneh/mengejutkan + fakta nyata yang menjelaskannya + twist di akhir.
Struktur naskah:
1) HOOK (shot 1): kejadian aneh dinyatakan sebagai fakta, tanpa "tahukah kamu". 1-2 kalimat pendek.
2) Shot 2 diawali "Jadi begini." lalu latar: kapan, di mana, siapa (taruhannya).
3) Eskalasi dengan tangga angka/waktu.
4) "Tapi..." atau "Lalu...": masalah / pembalikan.
5) Penjelasan alasan nyata (sains/sejarah) dengan perbandingan sehari-hari.
6) TWIST (shot terakhir): kalimat penutup 5-19 kata yang bikin penonton mengulang/berpikir; boleh menyambung ke hook.
Aturan bahasa: kalimat pendek, satu ide per kalimat. SEMUA angka di teks narasi ditulis sebagai kata seperti diucapkan ("sembilan belas delapan puluh dua", "dua ratus enam puluh tiga"), TIDAK boleh ada digit di field text.
Aturan etika (wajib): setiap klaim minimal 2 sumber independen; angka yang diperdebatkan pakai versi paling umum atau hindari; tidak ada kutipan karangan dari tokoh nyata (parafrase tidak langsung saja); tokoh nyata tidak dijadikan penjahat; tidak ada adegan sadis/luka/jenazah; korban disebut dengan hormat; tidak mengutip lirik/teks berhak cipta; bukan nasihat medis/keuangan; topik politik/SARA dihindari."""

def catalog_text():
    lines = []
    for sid, sc in CATALOG['scenes'].items():
        ps = []
        for k, v in sc['params'].items():
            ps.append(f"{k}: {'|'.join(v) if isinstance(v, list) else v}")
        extra = f"; ikon: {'|'.join(sc['icons'])}" if sc.get('icons') else ''
        lines.append(f"- {sid}: {sc['desc']}\n    params {{{'; '.join(ps)}}}{extra}\n    focus: {'|'.join(sc['focus'])}; events: {'|'.join(sc['events']) or '-'}; people: {'ya' if sc.get('people') else 'tidak'}")
    return '\n'.join(lines)

def compose_prompt(n, topic, research, feedback=''):
    cat = CATALOG
    example = {
        "title": "Lagu Nina Bobo yang Menyelamatkan Satu Pulau", "topic": "Smong, Simeulue 1907/2004",
        "shots": [
            {"key": "hook", "text": "Seorang kakek menyanyikan lagu tidur untuk cucunya. Isinya bukan bintang, tapi air laut yang surut.", "scene": "desa_pesisir", "params": {"time": "malam", "weather": "cerah", "state": "normal", "era": "modern"}, "focus": "rumah", "motion": "push", "label": "Pulau Simeulue, Aceh", "people": {"type": "warga", "count": 2, "action": "bernyanyi", "where": "rumah"}, "mood": "hangat", "sfx": ["jangkrik", "laut"], "events": [], "signs": []},
            {"key": "gempa", "text": "Dua puluh enam Desember dua ribu empat, gempa raksasa mengguncang dekat Aceh.", "scene": "peta", "params": {"region": "sumatra"}, "focus": "pin1", "motion": "drop", "label": "26 Desember 2004", "map": {"date": "26 DES 2004", "pins": [{"name": "Pusat gempa", "lon": 95.9, "lat": 3.3, "at": 7}], "rings": [{"lon": 95.9, "lat": 3.3, "at": 8}]}, "events": [{"type": "guncang", "at": 9}], "mood": "tegang", "sfx": ["gemuruh"], "signs": []},
            {"key": "tujuh", "text": "Dari sekitar delapan puluh ribu penduduknya, yang meninggal tujuh orang.", "scene": "angka", "params": {"items": [{"value": "±80.000", "sub": "penduduk Simeulue"}, {"value": "7", "sub": "meninggal"}], "theme": "gelap"}, "focus": "luas", "motion": "push", "events": [{"type": "hitung", "at": 2}, {"type": "hitung", "at": 8}], "mood": "harapan", "sfx": [], "signs": []}
        ],
        "captions": {"tiktok": "...", "instagram": "...", "youtube_title": "... #shorts", "youtube_description": "... Ilustrasi peristiwa nyata. Sumber: ..."},
        "thumbnail": {"shot": "hook", "title": "LAGU NINA BOBO|PENYELAMAT|SATU PULAU", "hl": 3, "sub": "Simeulue · Tsunami 2004"},
        "facts": [{"claim": "...", "sources": ["https://...", "https://..."]}],
        "omitted": ["angka korban yang berbeda antar sumber: dipakai versi paling umum"],
        "sources": ["https://...", "https://..."]
    }
    fb = ('PERBAIKI MASALAH BERIKUT DARI VERSI SEBELUMNYA:\n' + feedback + '\n') if feedback else ''
    return f"""{STYLE}

TUGAS: Tulis Episode {n} Arsip Bumi tentang: {topic}
Gunakan HANYA fakta dari catatan riset di bawah (sudah bersumber). Jangan menambah fakta baru.

=== CATATAN RISET ===
{research}
=== AKHIR CATATAN ===

{fb}
Video dibuat otomatis dari PUSTAKA ADEGAN 3D berikut (kartun 2D di dunia 3D). Untuk setiap shot pilih satu scene dan isi params dari opsi yang tersedia.
{catalog_text()}

Daftar lain:
- region peta: {'|'.join(cat['regions'])} (pilih yang paling sempit yang memuat semua pin)
- people.type: {'|'.join(cat['people_types'])}; people.action: {'|'.join(cat['people_actions'])}; people.count 0-6; people.where = salah satu focus scene (opsional)
- motion kamera: {'|'.join(cat['motions'])} ("travel" butuh focus2 + travel_at)
- mood musik: {'|'.join(cat['moods'])}
- sfx (maks 3 per shot): {'|'.join(cat['sfx'])}
- events global (semua scene): guncang, kilat, redup (redup = layar meredup saat menyebut korban)

ATURAN ADEGAN:
- {cfg('shots_min', 9)}-{cfg('shots_max', 12)} shot, total {cfg('words_min', 130)}-{cfg('words_max', 165)} kata. Setiap shot 1-2 kalimat, satu lokasi.
- Shot yang terjadi di tempat yang sama harus memakai scene+params yang SAMA PERSIS (kontinuitas); variasikan focus/motion.
- "at" pada events/signs/pin/route = indeks kata (mulai 0) di field text shot itu, saat visual muncul (sinkron dengan kata yang diucapkan).
- signs = papan angka/teks besar di layar (boleh digit, maks 18 huruf), mis. {{"text": "263", "sub": "penumpang & kru", "at": 15}}. Pakai untuk angka penting saja.
- label = pil tempat/tanggal di atas layar (maks 40 huruf), isi bila tempat/waktu berganti.
- peta: isi "map" dengan pins/rings/routes/plumes/areas (lon, lat desimal yang akurat) dan "date" opsional untuk kalender meja.
- Gunakan "tone": "sepia" untuk shot masa lampau yang jauh (opsional).
- Pilih scene yang paling dekat dengan isi kalimat; jika tidak ada yang cocok, pakai peta/papan/angka.
- Shot pertama harus paling menarik secara visual.

== ATURAN ENGAGEMENT (WAJIB, dari data performa channel) ==
- LOOP: kalimat terakhir dibuat menyambung mulus ke kalimat pertama (hook), sehingga saat video otomatis mengulang, penonton merasa ceritanya bersambung dan menonton lagi (replay menaikkan watch time). Contoh: penutup "...dan semua itu dimulai dari satu suara aneh di langit." lalu hook "Empat mesin jumbo jet mati bersamaan di atas Jawa."
- Hook shot 1 ≤ 14 kata, pola terbaik: ANGKA/KEJADIAN ANEH + ORANG BIASA, mis. "Empat mesin jumbo jet mati bersamaan di atas Jawa." / "Seorang kakek menyanyikan lagu tidur yang menyelamatkan satu pulau." Kalimat pertama harus bikin orang berhenti scroll tanpa konteks.
- DILARANG membuka/menjuduli dengan gaya dokumenter: "Ketika...", "Saat...", "Kisah...", "Sejarah...", "Misteri...".
- Ada manusia nyata/biasa di pusat cerita (pilot, nelayan, anak, warga), bukan hanya alam/angka.
- Shot terakhir atau tepat sebelumnya: satu pertanyaan pendek ke penonton yang mudah dijawab di komentar (pilihan/pendapat), mis. "Kalau kamu di kapal itu, kamu lompat atau bertahan?" Pertanyaan ini juga ditulis di caption.
CAPTION: tiktok = kalimat hook + pertanyaan komentar yang sama + 3-5 hashtag spesifik termasuk #arsipbumi (nama peristiwa/tempat, mis. #merapi #sejarahindonesia, bukan #fyp/#viral) (≤150 huruf); instagram = hook + 2-3 kalimat cerita + pertanyaan komentar + ajakan "kirim ke teman yang suka sejarah" + TEPAT 3-5 hashtag spesifik (Instagram membatasi 5); youtube_title (≤60 huruf, memakai pola hook di atas, BUKAN "Ketika/Saat...", diakhiri #shorts); youtube_description (2 kalimat + pertanyaan + "Ilustrasi peristiwa nyata. Sumber: ..." + 3 hashtag).
THUMBNAIL: title 2-3 baris pendek dipisah "|" (huruf besar, ≤16 huruf per baris) berisi inti hook (angka/kejadian aneh), hl = nomor baris yang diwarnai emas, sub = "Tempat · Tahun".

Balas HANYA JSON valid dengan bentuk seperti contoh ini (isi lengkap, jangan pakai "..."):
{json.dumps(example, ensure_ascii=False, indent=1)}
"""

def research_prompt(topic, used):
    pick = '' if topic else f"""Belum ada topik. Pilih SATU kisah nyata baru yang cocok (Indonesia diutamakan, sesekali dunia), BUKAN salah satu dari yang sudah tayang: {'; '.join(used[-80:])}.
Tulis topik terpilih di baris pertama dengan format: TOPIK: <judul singkat>
""" + f"""Episode yang SUDAH tayang (jangan mengulang peristiwa yang sama, cari sudut dan fakta yang berbeda dari ini): {'; '.join(used[-80:])}.
"""
    return f"""{STYLE}

{pick}Riset mendalam (pakai Google Search) untuk topik: {topic or '(pilih sendiri)'}
Tulis catatan riset dalam bahasa Indonesia berisi:
1. Kronologi singkat (tanggal, tempat, tokoh yang terlibat secara netral).
2. 8-15 fakta kunci dengan angka. Untuk SETIAP fakta cantumkan minimal 2 URL sumber independen. Tandai fakta yang hanya punya 1 sumber dengan [1 SUMBER] (tidak akan dipakai).
3. Angka yang berbeda antar sumber: sebutkan versinya dan mana yang paling umum dipakai.
4. Sudut "aneh/mengejutkan" untuk hook (utamakan angka mengejutkan + orang biasa yang mengalaminya) dan ide twist penutup.
5. Hal sensitif yang harus dihindari.
6. Koordinat lon/lat desimal untuk lokasi-lokasi penting (untuk peta).
"""

def factcheck_prompt(ep):
    script = '\n'.join(f"[{s['key']}] {s['text']}" for s in ep['shots'])
    signs = '\n'.join(f"[{s['key']}] papan: {g['text']} {g.get('sub', '')}" for s in ep['shots'] for g in s.get('signs', []))
    labels = '\n'.join(f"[{s['key']}] label: {s['label']}" for s in ep['shots'] if s.get('label'))
    return f"""Periksa fakta naskah video sejarah berikut dengan Google Search. Untuk setiap klaim faktual (tanggal, angka, tempat, nama), cek apakah didukung minimal 2 sumber terpercaya.
NASKAH:
{script}
TEKS DI LAYAR:
{signs}
{labels}

Balas HANYA JSON: {{"ok": true/false, "issues": [{{"key": "<kunci shot>", "problem": "...", "fixed_text": "<teks shot pengganti yang benar, angka ditulis sebagai kata, panjang mirip>"}}]}}
Isi issues hanya untuk kesalahan nyata (fakta salah, angka salah, tanggal salah, klaim tanpa dasar). Gaya bahasa bukan masalah. Jika semua benar: {{"ok": true, "issues": []}}"""
