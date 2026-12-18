# Master database suara Arsip Bumi

Semua suara narator disimpan di sini. Pipeline memakai suara yang tercatat sebagai `"aktif"` di
[`voices.json`](voices.json): narasi dibuat dengan TTS dasar (`dasar_tts`), lalu warna suaranya
dikloning ke `referensi` memakai OpenVoice V2 (gratis, jalan di GitHub Actions).

```
voice/
├── voices.json                      ← daftar suara + suara aktif
└── library/
    └── narator-arsip-bumi/
        ├── referensi.mp3            ← rekaman acuan (10–30 detik)
        └── sampel_klon.mp3          ← contoh hasil klon
```

## Suara yang tersedia

| id | jenis | sumber | dasar TTS | status |
|---|---|---|---|---|
| `narator-arsip-bumi` | laki-laki | ElevenLabs Voice Design (suara buatan AI) | id-ID-ArdiNeural | aktif |

## Menambah suara baru
1. Buat folder `library/<id-suara>/` dan upload `referensi.mp3` (20–30 detik, bergaya narasi, tanpa musik).
2. Tambahkan entri di `voices.json` (salin entri yang ada, ganti `id`, `referensi`, `dasar_tts`:
   `id-ID-ArdiNeural` untuk suara laki-laki, `id-ID-GadisNeural` untuk perempuan).
3. Ganti `"aktif"` ke id baru → workflow **5. Uji Suara Kloning** otomatis membuat sampel di Releases → `uji-suara`.

Mematikan kloning: isi `"aktif": null` (atau `"voice_clone": "mati"` di config/channel.json).

Hanya pakai suaramu sendiri, suara buatan AI (mis. Voice Design), atau suara orang yang sudah memberi izin langsung.
