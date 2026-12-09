# Kilas Chat

Rekap lucu chat WhatsApp: si paling bawel, si paling fast respon, si tukang begadang, jam paling rame, streak, emoji dan kata andalan, lalu kartu siap dibagikan ke story.

**Privasi:** semua diproses di browser pengguna. Tidak ada server, database, akun, atau analitik. Isi pesan tidak pernah muncul di kartu share.

## Isi
- `site/`: website statis, langsung di-deploy.
  - `parser.js`: pembaca ekspor chat WhatsApp (Android/iPhone, bahasa Indonesia/Inggris, format tanggal DMY/MDY/YMD, AM/PM, multi-baris, media, pesan dihapus, pesan sistem) + statistik.
  - `zip.js`: pembaca ZIP mini (ekspor iPhone), memakai `DecompressionStream`.
  - `app.js`: tampilan cerita, kartu share 1080×1920 (canvas) untuk setiap slide + kartu ringkasan; pengguna memilih kartu mana yang dibagikan, contoh chat fiktif.
  - `sw.js` + `manifest.webmanifest`: bisa dipasang sebagai aplikasi; di Android, Kilas Chat muncul di menu **Bagikan** saat "Ekspor chat" (Web Share Target).
- `test/run.js`: tes pembaca dengan contoh chat fiktif (`node test/run.js`).

## Deploy (Cloudflare Workers)
`npx wrangler deploy`

## Status (9 Des 2026)
- 9 tes pembaca lulus (Android EN/ID, iPhone, ZIP, ISO, 200 ribu pesan ±3 detik).
- Sudah dicek di browser lokal (ukuran HP): semua slide, kartu share, dan ZIP iPhone. Tidak ada error console.
- Belum dites dengan ekspor chat asli dari HP sungguhan, dan Share Target Android belum dicoba di HP.
- Online di https://kilas-chat.muhammad0chairul.workers.dev (Cloudflare Workers).
