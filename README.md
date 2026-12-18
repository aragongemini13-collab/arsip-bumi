# Arsip Bumi: pipeline video otomatis (GitHub Actions + Gemini)

Video 60 detik kisah nyata sejarah & bencana untuk TikTok, Reels, dan Shorts, dibuat otomatis:

```
config/topics.txt ──► [1. Naskah]  Gemini + Google Search: riset → naskah → rencana adegan → cek fakta
                         │          hasil: Issue "Ep.05 naskah siap" + episodes/ep005/ (naskah, fakta, caption)
                         ▼
        Anda upload MP3 ElevenLabs ke episodes/ep005/   (atau mode TTS: tidak perlu apa-apa)
                         ▼
                      [2. Video]  timing suara → musik & efek suara → render 3D paralel (8 runner)
                                  → gabung → thumbnail → GitHub Release (dan Drive bila diaktifkan)
```

Hasil per episode: `Arsip_Bumi_EpNN_Judul.mp4`, `..._thumbnail.png`, `captions.md`, `contact_sheet.jpg` di tab **Releases**, plus `script.md` (fakta + sumber) di folder `episodes/epNNN`. Google Drive opsional.

## 1. Pasang (sekali saja)

1. **Settings › Actions › General › Workflow permissions** pilih **Read and write permissions**, lalu Save.
2. **Settings › Secrets and variables › Actions › New repository secret**:
   - `GEMINI_API_KEY`: satu-satunya secret yang **wajib**. Ambil di aistudio.google.com › Get API key.
3. Selesai. Google Drive **tidak wajib**: tanpa Drive, semua lewat GitHub (lihat bagian 3).

**Opsional: Google Drive.** Skema dan nama secret-nya sama dengan repo dimasNarik, jadi isi dengan nilai yang sama:

| Secret | Isi |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Seluruh isi file JSON service account. Folder `DRIVE_FOLDER_ID` harus di-share ke email service account sebagai Editor |
| `DRIVE_WEBHOOK_URL` | URL Web App Apps Script (`.../exec`) untuk upload. Dicoba lebih dulu, sama seperti di dimasNarik |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` | OAuth Drive. Kalau diisi, dipakai untuk semua akses Drive |
| `DRIVE_FOLDER_ID` | ID folder Drive khusus Arsip Bumi. Setiap episode dibuatkan subfolder `EpNNN - Judul` di dalamnya |

Minimal isi salah satu: **service account + webhook**, atau **OAuth**. Kalau tidak ada yang diisi, pipeline tetap jalan lewat GitHub saja (Issue + Releases).

**Opsional: Variables** (tab sebelah Secrets):

| Variable | Pilihan | Bawaan |
|---|---|---|
| `VOICE_MODE` | `drive` (Anda upload MP3) / `tts` (otomatis penuh) | `drive` |
| `TTS_PROVIDER` | `edge` (gratis) / `gemini` / `elevenlabs` | `edge` |
| `TTS_VOICE` | mis. `id-ID-ArdiNeural`, `id-ID-GadisNeural` (edge) atau `Charon`, `Puck` (gemini) | `id-ID-ArdiNeural` |
| `GEMINI_MODEL` | tidak perlu diisi. Hanya untuk memaksa satu model tertentu | kosong = otomatis dari model terbesar ke terkecil |

Kalau memakai TTS ElevenLabs, tambahkan secret `ELEVENLABS_API_KEY` dan `ELEVENLABS_VOICE_ID`.

## 2. (Opsional) Membuat akses Google Drive

Kalau secret di repo dimasNarik masih Anda simpan, cukup salin nilainya. Kalau mau membuat OAuth baru:
1. console.cloud.google.com › APIs & Services › aktifkan **Google Drive API**.
2. OAuth consent screen: External, tambahkan email Anda sebagai test user, lalu **Publish app**.
3. Credentials › OAuth client ID tipe **Web application**, dengan redirect URI `https://developers.google.com/oauthplayground`.
4. Buka developers.google.com/oauthplayground › ⚙️ › *Use your own OAuth credentials* › scope `https://www.googleapis.com/auth/drive` › Authorize › Exchange, lalu salin refresh token.

## 3. Pemakaian sehari-hari

1. **Naskah otomatis.** Workflow *1. Naskah* jalan tiap hari pukul 03.00 WIB, dan hanya membuat naskah kalau stok naskah yang menunggu suara < 2. Setiap naskah baru muncul sebagai **Issue** di tab Issues (notifikasi masuk ke email/aplikasi GitHub). Isinya teks siap tempel ke ElevenLabs, plus link fakta, sumber, dan caption.
2. **Upload suara.** Dari HP atau komputer, buka repo › folder `episodes/epNNN` › **Add file › Upload files** › tarik MP3-nya › **Commit changes**. Link uploadnya juga ada di Issue. (Kalau Drive aktif, upload ke folder Drive episode juga bisa.)
3. **Video otomatis.** Begitu MP3 masuk, workflow *2. Video* langsung jalan (±20–30 menit). Hasilnya:
   - tab **Releases** › `Ep.NN: Judul` berisi MP4, thumbnail PNG, `captions.md`, contact sheet;
   - Issue episode diberi komentar link video lalu ditutup.
4. **Otomatis penuh tanpa rekam suara:** isi variable `VOICE_MODE` = `tts`.
5. **Manual.** Tab **Actions** › pilih workflow › **Run workflow**. Di *1. Naskah* bisa mengisi topik atau nomor episode; di *2. Video* bisa memilih episode dan sumber suara.

**Cek fakta sebelum merekam suara:** baca `script.md` (fakta, sumber, catatan cek fakta otomatis). Kalau ada yang salah, edit `episodes/epNNN/episode.json` dan `SHOTS.txt` di repo (teks harus sama persis dengan yang direkam), atau jalankan ulang *1. Naskah* dengan nomor episode yang sama.

**Topik** diatur di `config/topics.txt` (130 ide). Kalau habis, Gemini memilih topik baru sendiri tanpa mengulang topik lama.

Status setiap episode tercatat di `episodes/index.json`: `menunggu_suara` → `dirender` → `selesai`.

### Episode lama & topik ganda
- `episodes/ep001`–`ep004` berisi episode yang dibuat manual (naskah, SHOTS, caption, thumbnail, `video.mp4`). Workflow **3. Arsip ke Releases** otomatis menjadikannya Release `ep001`–`ep004`.
- Episode lain yang dibuat di luar pipeline: buat folder `episodes/epNNN/`, taruh `video.mp4` (+ `thumbnail.png`, `captions.md`), dan tambahkan entri `"status": "selesai"` beserta `topic` di `episodes/index.json`.
- Topik yang sudah ada di `index.json` tidak akan dibuat lagi: pipeline melewati topik dengan nama tempat yang sama dan tahun yang sama (atau tanpa tahun). Topik "Kelud 2014" tetap boleh karena tahunnya beda dari "Kelud 1919". Kalau memang ingin mengulang, centang **force**.

### Pustaka adegan (v2)
Selain adegan bencana & sejarah Nusantara, tersedia: **prasejarah** (dinosaurus per era, asteroid & dampaknya), **zaman_es** (mamut, manusia purba), **gua** (api unggun, lukisan gua), **medan_perang** (kuno, abad pertengahan, mesiu, Perang Dunia, Nusantara; latar padang/benteng/pantai), **situs_kuno** (piramida, Borobudur, candi Hindu, kuil Yunani, Stonehenge, Colosseum, kota kuno + gunung api), **padang** (tornado, badai debu, kekeringan, banjir). Tokoh baru: manusia_purba, prajurit_kuno, ksatria, prajurit_nusantara, tentara, tentara_lama; aksi serbu & bertarung; musik epik & purba. Uji visual: `tests/ancient_scenes.json`.

### Upload otomatis ke TikTok, Instagram, YouTube (workflow 4)
Setiap hari workflow **4. Upload Otomatis** mengambil episode tertua yang sudah selesai tapi belum diposting, menunggu sampai **12:00 WIB** (ubah lewat variable `JAM_POSTING`), lalu memposting. Episode yang sudah diposting dicatat di `episodes/index.json` (field `diposting`), jadi tidak terposting dua kali. Skemanya sama dengan Dimas Narik; tujuan yang secret-nya kosong dilewati:

| Tujuan | Secret | Catatan |
| --- | --- | --- |
| TikTok + Instagram via Zernio | `ZERNIO_API_KEY` | Hubungkan akun TikTok & IG Arsip Bumi di zernio.com. Langsung publik (app Zernio sudah lolos audit TikTok). Cek key: Run workflow, isi ep = `cek`. |
| YouTube bersama (dengan Dimas Narik) | `ZERNIO_YT_API_KEY` | Key akun Zernio terpisah yang hanya berisi 1 channel YouTube. Key yang sama dipasang di repo dimasnarik. |
| Telegram (video + caption ke HP) | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Cadangan upload manual + laporan link yang sudah tayang. |
| Instagram Reels langsung via Meta | `IG_USER_ID`, `IG_ACCESS_TOKEN` | Hanya dipakai kalau IG tidak lewat Zernio. Token berlaku 60 hari. |

**Notifikasi email:** setiap posting berhasil, workflow membuat Issue (langsung ditutup) yang me-mention pemilik repo, jadi GitHub mengirim email ke alamat akun GitHub-mu. Upload yang gagal juga me-mention kamu. Mau email dari Gmail sendiri / ke alamat lain? Isi secret `SMTP_USER` (alamat Gmail) dan `SMTP_PASS` (App Password Gmail), opsional variable `EMAIL_TO`.

Posting manual: Actions → 4. Upload Otomatis → Run workflow (isi nomor episode, atau kosong untuk antrian berikutnya). Kalau gagal, muncul Issue berisi penyebab umum dan cara mengulang.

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
- Nama model Gemini sering berganti. Tidak ada daftar model tetap: pipeline mengambil semua model Gemini yang tersedia di API key Anda, lalu mencoba **dari yang terbesar ke terkecil** (Ultra → Pro → Flash → Flash-Lite, versi terbaru dulu). Model yang kuotanya habis langsung dilewati, dan model yang berhasil dipakai lagi untuk langkah berikutnya.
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
- `429` / `RESOURCE_EXHAUSTED`: semua model di API key kehabisan kuota. Tunggu reset harian, atau aktifkan billing di AI Studio.
- `Tidak ada episode yang siap`: belum ada MP3 di folder episode. Ini normal.
- Pause tidak ditemukan saat timing suara: kalimat yang direkam berbeda dengan `SHOTS.txt`. Samakan teksnya, lalu jalankan ulang *2. Video*.
