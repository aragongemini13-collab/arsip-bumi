# Arsip Bumi: pipeline video otomatis (GitHub Actions + Gemini)

Video 60 detik kisah nyata sejarah & bencana untuk TikTok, Reels, dan Shorts, dibuat otomatis:

```
config/topics.txt ──► [1. Naskah]  Gemini + Google Search: riset → naskah → rencana adegan → cek fakta
                         │          hasil: folder Drive "Ep005 - Judul" berisi Naskah_ElevenLabs.txt, script.md, captions.md
                         ▼
        Anda upload MP3 ElevenLabs ke folder itu   (atau mode TTS: tidak perlu apa-apa)
                         ▼
                      [2. Video]  timing suara → musik & efek suara → render 3D paralel (8 runner)
                                  → gabung → thumbnail → upload ke folder Drive yang sama
```

Isi folder Drive per episode setelah selesai: `Arsip_Bumi_EpNN_Judul.mp4`, `..._thumbnail.png`, `captions.md`, `contact_sheet.jpg`, `script.md` (fakta + sumber), `Naskah_ElevenLabs.txt`.

## 1. Pasang (sekali saja)

1. **Buat repo GitHub baru** (mis. `arsip-bumi`), lalu masukkan seluruh isi zip ini. Folder `.github` wajib ikut, jadi pakai GitHub Desktop atau `git push`, karena upload lewat web kadang melewatkan folder berawalan titik.
   - Repo **public**: menit Actions gratis tanpa batas.
   - Repo **private**: 2.000 menit gratis per bulan. Satu episode memakai sekitar 90–120 menit (8 runner paralel), jadi cukup untuk ±15–20 episode per bulan.
2. **Settings › Actions › General › Workflow permissions** pilih **Read and write permissions**.
3. **Settings › Secrets and variables › Actions › Secrets**, tambahkan:

| Secret | Isi |
|---|---|
| `GEMINI_API_KEY` | API key Gemini (aistudio.google.com), boleh sama dengan Dimas Narik |
| `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET`, `GDRIVE_REFRESH_TOKEN` | Akses Google Drive milik Anda (lihat bagian 2) |
| `GDRIVE_FOLDER_ID` | ID folder Drive "Arsip Bumi" (bagian akhir URL folder). Kosongkan untuk dibuat otomatis |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Opsional, hanya jika memakai TTS ElevenLabs |

   Alternatif Drive: `GDRIVE_SERVICE_ACCOUNT` (isi JSON service account). Service account tidak punya kuota sendiri, jadi folder tujuannya harus ada di Shared Drive.

4. **Variables** (opsional, tab sebelah Secrets):

| Variable | Pilihan | Bawaan |
|---|---|---|
| `VOICE_MODE` | `drive` (MP3 dari Anda) / `tts` (otomatis penuh) | `drive` |
| `TTS_PROVIDER` | `edge` (gratis) / `gemini` / `elevenlabs` | `edge` |
| `TTS_VOICE` | mis. `id-ID-ArdiNeural`, `id-ID-GadisNeural` (edge) atau `Charon`, `Puck` (gemini) | `id-ID-ArdiNeural` |
| `GEMINI_MODEL` | paksa model tertentu, mis. `gemini-2.5-flash` saat kuota Pro habis | kosong (otomatis) |

## 2. Membuat GDRIVE_REFRESH_TOKEN

Kalau pipeline Dimas Narik sudah memakai OAuth Drive, Anda bisa memakai client ID, secret, dan refresh token yang sama. Kalau belum:

1. Google Cloud Console › APIs & Services › aktifkan **Google Drive API**.
2. Buat **OAuth client ID** tipe **Desktop app**.
3. OAuth consent screen: tambahkan email Anda sebagai test user, lalu **Publish app**. Kalau tidak di-publish, token kedaluwarsa setiap 7 hari.
4. Di komputer: `python3 pipeline/drive_token.py CLIENT_ID CLIENT_SECRET`, lalu ikuti petunjuknya.

## 3. Pemakaian sehari-hari

- **Otomatis.** Workflow *1. Naskah* jalan setiap hari pukul 03.00 WIB. Naskah baru hanya dibuat kalau stok naskah yang menunggu suara kurang dari 2 (`scripts_ahead` di `config/channel.json`).
- **Upload suara.** Buka folder Drive episode, tempel `Naskah_ElevenLabs.txt` ke ElevenLabs, lalu upload MP3-nya ke folder yang sama. Tidak perlu diganti nama.
- **Video.** Workflow *2. Video* mengecek setiap 2 jam. Begitu MP3 ditemukan, video langsung dibuat (±20–30 menit), lalu hasilnya muncul di folder yang sama.
- **Manual.** Buka tab **Actions**, pilih workflow, lalu **Run workflow**:
  - *1. Naskah*: isi topik tertentu atau nomor episode.
  - *2. Video*: pilih episode dan sumber suara (`drive` / `tts`).
- **Cek fakta sebelum merekam suara.** Baca `script.md` di Drive (fakta, sumber, catatan cek fakta otomatis). Kalau ada yang salah, edit `episodes/epNNN/episode.json` dan `SHOTS.txt` di repo (teks harus sama dengan yang Anda rekam), atau jalankan ulang *1. Naskah* dengan nomor episode yang sama.
- **Topik.** Atur di `config/topics.txt` (130 ide tersedia). Kalau habis, Gemini memilih topik baru sendiri dan tidak mengulang topik lama.

Status setiap episode tercatat di `episodes/index.json`:
`menunggu_suara` → `dirender` → `selesai` (mode TTS: `siap_video` → `dirender` → `selesai`).

## 4. Cara kerja visual

Gemini tidak menulis kode. Ia memilih adegan dari **pustaka 18 adegan 3D** (`engine/src/catalog.json`) lalu mengisi parameternya:

| | |
|---|---|
| Alam | peta (19 region, pin/rute/gelombang/abu), gunung api, desa pesisir, laut & kapal, hutan, gurun, salju, sawah |
| Kota | kota lama (kolonial/Eropa/Asia), kota modern, pelabuhan, bandara |
| Ruang & langit | ruang (kelas/kantor/lab/rumah/ruang kontrol/museum/perpustakaan/ruang sidang), interior pesawat, langit (pesawat/meteor/komet/gerhana/aurora/satelit/balon) |
| Penjelas | papan bergambar 3 panel (20 ikon), garis waktu, panggung angka |

Ditambah 11 jenis tokoh, 8 aksi, event yang sinkron dengan kata (gempa, meletus, surut, gelombang, mesin mati, dan lain-lain), 8 mood musik, dan 21 jenis efek suara. Semuanya dibuat dengan kode, tanpa file gambar atau suara berlisensi.

Data aneh dari Gemini tidak akan membuat render gagal: semua isian diperiksa ulang (`pipeline/validate.py` dan `engine/src/engine.js`) dan diganti nilai aman bila tidak dikenal.

## 5. Supaya stabil bertahun-tahun

- Semua versi dikunci: Node 22 LTS, Python 3.12, Remotion 4.0.242, three.js 0.169, dan paket Python (`requirements.txt`), plus `package-lock.json`.
- Nama model Gemini sering berganti. Pipeline mencoba `GEMINI_MODEL`, lalu daftar di `config/channel.json`, lalu **mencari sendiri model Pro/Flash terbaru** yang tersedia di akun Anda.
- TTS punya cadangan otomatis: jika provider pilihan gagal, pipeline mencoba `edge`, lalu `gemini`.
- Render memakai Chrome bawaan runner. Kalau suatu saat tidak ada, Remotion mengunduh sendiri.
- Kalau GitHub mengganti image runner, ubah `ubuntu-24.04` di `.github/workflows/*.yml` ke versi yang tersedia.
- Menambah adegan baru: buat `engine/src/scenes/nama.js` (pola sama dengan adegan lain), daftarkan di `scenes/index.js` dan `catalog.json`. Gemini otomatis ikut memakainya karena prompt dibangun dari katalog.

## 6. Uji di komputer sendiri (opsional)

```bash
cd engine && npm ci && cd ..
pip install -r requirements.txt
GEMINI_API_KEY=... python3 pipeline/naskah.py --topic "Letusan Kelud 1919" --force
python3 pipeline/video.py local --ep 5 --voice tts     # semua tahap di satu mesin (lama, ±1 jam)
```

## 7. Kalau gagal

Buka tab **Actions**, klik run yang merah, lalu baca baris terakhir log:
- `GEMINI_API_KEY belum diisi`, `Drive OAuth gagal`: cek Secrets.
- `429` / `RESOURCE_EXHAUSTED`: kuota Gemini habis. Tunggu reset harian, atau isi `GEMINI_MODEL=gemini-2.5-flash`.
- `Tidak ada episode yang siap`: belum ada MP3 di folder Drive episode. Ini normal.
- Pause tidak ditemukan saat timing suara: kalimat yang direkam berbeda dengan `SHOTS.txt`. Samakan teksnya, lalu jalankan ulang *2. Video*.
