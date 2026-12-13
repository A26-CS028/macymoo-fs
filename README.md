# macymoo-fs

Repo Full Stack proyek macymoo untuk UMKM macyourmoo, Capstone Asah 2026, tim A26-CS028. Isinya situs pre-order untuk pembeli dan dasbor admin untuk pemilik usaha.

## Fitur

Pembeli tidak perlu akun. Yang tersedia:

- Form pre-order di `/pesan`. Ada empat menu dengan opsi tingkat pedas, tambah keju, dan ayam dada atau paha (tergantung menu). Pembeli bisa menulis catatan per item, memilih tanggal kirim paling cepat besok, dan memilih diantar atau ambil sendiri. Form dilindungi Cloudflare Turnstile, dibatasi 20 pesanan per 10 menit per IP, dan menolak pesanan baru dari nomor HP yang sudah punya 3 pesanan menunggu konfirmasi.
- Halaman status pesanan di `/s/<token>`. Link-nya dikirim lewat pesan WhatsApp. Dari halaman ini pembeli bisa mengirim bukti bayar atau meminta pembatalan lewat WhatsApp dengan pesan yang sudah terisi; pembatalan tetap dilakukan admin. Beranda menampilkan pita "Pesananmu" berisi paling banyak 3 pesanan yang dikirim dari perangkat itu. Halaman status dan ulasan dikirim dengan `Referrer-Policy: no-referrer` supaya token di URL tidak ikut terbawa ke situs lain.
- MooBot, widget chat untuk pertanyaan soal menu, harga, dan aturan. Satu pertanyaan maksimal 200 huruf, dengan batas 20 pertanyaan per 10 menit per IP. Di bawah jawaban tertentu ada tombol ke WhatsApp dan Instagram Macyourmoo. Jawabannya dibuat di [macymoo-ai](https://github.com/A26-CS028/macymoo-ai), yang lebih dulu mengklasifikasi intent pesan: keluhan dibalas permintaan maaf dan dikabarkan ke admin, pertanyaan di luar usaha ditolak.
- Ulasan lewat `/ulasan/<token>`, berlaku 7 hari setelah pesanan selesai. Ulasan tampil setelah disetujui admin. Ada juga halaman Aturan Pemesanan dan Kebijakan Privasi.

Dasbor admin di `/dapur`:

- Pesanan Masuk: konfirmasi, kirim tagihan (batas bayar 4 jam), catat DP, pelunasan, atau refund, buat invoice PDF dan revisinya, jadwal ulang, batal, serta tandai terkirim dan selesai. Bila link status bocor, tombol Buat link baru mematikan link lama dan menyiapkan pesan WhatsApp berisi link baru.
- Daftar Masak per tanggal, lengkap dengan label MooLabel dari catatan pembeli.
- MacLab untuk pesanan khusus: item bebas, bundling, bonus, dan beberapa tanggal kirim dalam satu pesanan.
- Rekap harian dan mingguan (omzet, dibayar bersih, tagihan belum terbayar, belum ditagih), bisa diunduh sebagai Excel, dengan panel 5 pertanyaan bisnis tim Data Science (omzet per menu, hari terpadat, pesanan diundur/dibatalkan/lewat batas bayar, tagihan terbuka, opsi kustom).
- Kelola menu dan harga, atur rekening bank, QRIS, nomor WhatsApp, dan tanggal tutup, moderasi ulasan (dengan label sentimen positif/negatif dari model AI sebagai bantuan baca; bila label berlawanan dengan bintang, yang tampil "Perlu dibaca"), baca dan hapus permanen keluhan dari chat MooBot, serta anonimkan data pelanggan.
- Akun & Keamanan: ganti username, kata sandi, dan email pemulihan. Lupa kata sandi dipulihkan lewat kode yang dikirim ke email. Permintaan login dan admin yang mengubah data dari situs lain ditolak lewat cek `Origin`.
- Panduan Dasbor: video tur dan buku panduan PDF (`frontend/public/panduan/`).
- Notifikasi Telegram ke admin untuk pesanan baru dan keluhan yang dikenali MooBot (opsional, tanpa data pribadi).

## Isi repo

| Folder | Isi |
|---|---|
| `frontend/` | React (Vite, Tailwind), di-deploy ke Vercel. Semua panggilan API lewat Axios di `src/api/client.js` |
| `backend/` | Express, migrasi Neon, di-deploy ke Vercel |
| `docs/` | `openapi.yaml` (kontrak API), `erd.md` |
| `mock/` | Server tiruan dari `openapi.yaml` untuk AI dan DS |

## Repo terkait

- [macymoo-ai](https://github.com/A26-CS028/macymoo-ai): FastAPI (MooLabel, MooBot dengan klasifikasi intent, sentimen ulasan), pelatihan model
- [macymoo-ds](https://github.com/A26-CS028/macymoo-ds): analisis data, dataset MooLabel, dan dataset sentimen ulasan

## Deploy

| Bagian | URL |
|---|---|
| Frontend | https://macymoo-web.vercel.app |
| Backend (API) | https://macymoo-api.vercel.app/api/v1 |
| Bagian | URL |
|---|---|
| Frontend | https://macymoo-web.vercel.app |
| Backend (API) | https://macymoo-api.vercel.app/api/v1 |
| Dokumentasi API (Swagger UI) | https://macymoo-api.vercel.app/api-docs |

Keduanya di-deploy otomatis dari branch `main` lewat integrasi Git Vercel, dengan root directory `frontend/` dan `backend/`.

## Desain

Mockup Figma: https://www.figma.com/design/vvH3jTbLEcR6hImzu1KNv3/macyourmoo?node-id=115-1647

## Kontrak API

Kontrak API hanya diubah di `docs/openapi.yaml`. Setiap perubahan dikabari ke semua path (FS, AI, DS).

## Aturan kerja

- `main` dilindungi. Kerjakan di branch `feat/...`, `fix/...`, atau `docs/...`.
- Pull request wajib di-review rekan satu path sebelum merge.
- `.env` tidak di-commit; nilai asli disimpan di environment variable Vercel.
- Repo tidak boleh berisi nama, nomor HP, alamat, atau invoice asli.

## Menjalankan lokal

Butuh Node.js 22 ke atas (backend memakai `node --env-file`, tes frontend memakai pola glob `node --test`) dan database PostgreSQL. Neon bisa dipakai. Buat branch database sendiri untuk uji, jangan pakai database production.

### 1. Database

Jalankan migrasi berurutan, lalu seed menu contoh (opsional):

```bash
psql "$DATABASE_URL" -f backend/migrations/001_init.sql
psql "$DATABASE_URL" -f backend/migrations/002_recap_view.sql
psql "$DATABASE_URL" -f backend/migrations/003_admin_akun.sql
psql "$DATABASE_URL" -f backend/migrations/004_menu_hapus.sql
psql "$DATABASE_URL" -f backend/seeds/dev_seed.sql
```

Tanpa `psql`, isi file yang sama bisa ditempel di SQL Editor Neon. `001_init.sql` hanya untuk database kosong. `002`, `003`, `004`, dan seed aman dijalankan ulang.

### 2. Backend (`http://localhost:3000/api/v1`)

```bash
cd backend
cp .env.example .env
npm install
ADMIN_PASSWORD='kata-sandi-minimal-10-karakter' npm run create-admin -- nama-admin
npm run dev
```

Isi `.env`:

| Variabel | Lokal |
|---|---|
| `DATABASE_URL` | Connection string database uji |
| `JWT_SECRET` | Minimal 32 karakter acak; server menolak start kalau kurang |
| `FRONTEND_ORIGIN` | `http://localhost:5173` |
| `TURNSTILE_SECRET_KEY` | Kunci uji Cloudflare `1x0000000000000000000000000000000AA` (selalu lolos) |
| `AI_SERVICE_URL`, `AI_INTERNAL_SECRET` | Kosongkan bila MooLabel/MooBot/sentimen tidak diuji. Bila diisi: `http://localhost:8000` (macymoo-ai lokal) dan secret yang sama dengan `INTERNAL_SECRET` di sana |
| `AI_TIMEOUT_MS` | Kosongkan (bawaan 3000 ms). Ini batas tunggu panggilan ke macymoo-ai. Bila terlewat, pesanan tetap tersimpan tanpa label MooLabel dan daftar ulasan tampil tanpa label sentimen |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_CHAT_ID` | Opsional. Notifikasi pesanan baru ke chat Telegram admin (token dari @BotFather, chat ID admin dengan bot). Kosongkan salah satu = notifikasi mati, pesanan tetap jalan. Pesan pesanan hanya berisi kode, tanggal, menu, subtotal, dan label MooLabel; tanpa nama, nomor HP, alamat, atau isi catatan. Keluhan yang dikenali MooBot juga dikabarkan ke chat ini, tanpa isi pesannya |
| `BLOB_READ_WRITE_TOKEN` | Hanya untuk unggah foto menu |
| `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Kosongkan: kode verifikasi admin dicetak di log backend. Untuk kirim email sungguhan, isi Gmail dan App Password Google |

`create-admin` membuat akun admin, atau mengganti kata sandinya kalau username sudah ada. Kata sandi minimal 10 karakter. Setelah itu username, kata sandi, dan email pemulihan bisa diganti sendiri di dasbor (Akun & Keamanan).

### 3. Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

Vite meneruskan `/api` ke `http://localhost:3000`, jadi `VITE_API_URL` tidak perlu diisi. Tanpa `VITE_TURNSTILE_SITE_KEY`, mode dev memakai kunci uji Cloudflare. Halaman admin ada di `/dapur`.

Selama `npm run dev`, mock di browser aktif secara bawaan: endpoint yang ada di `src/api/mock.js` (menu, tanggal tutup, ulasan, dan pembuatan pesanan beserta status-nya) dijawab tanpa backend, sedangkan endpoint lain tetap diteruskan ke backend asli. Isi `VITE_MOCK=false` di `frontend/.env` kalau ingin memakai backend sepenuhnya. Mock tidak ikut ke build produksi.

Panggilan API frontend memakai satu instance Axios (`src/api/client.js`): base URL `VITE_API_URL` (bawaan `/api/v1`), cookie sesi ikut (`withCredentials`), dan body JSON dikirim dengan `Content-Type: application/json`. Respons di luar 2xx diubah `src/api/apiError.js` menjadi `Error` dengan `status`, `code`, `details`, dan `retryAfter` sesuai format error di `openapi.yaml`. Kalau jaringan putus, `status` kosong dan halaman menampilkan pesan koneksi. Respons 401 dari route `/admin` mengembalikan admin ke halaman login. Untuk server tiruan dari `openapi.yaml`, lihat `mock/README.md`.

### 4. Tes

```bash
npm --prefix backend test    # 229 tes, tanpa database (pool diganti tiruan)
npm --prefix frontend test   # 21 tes fungsi bantu dan pembentuk error API
npm --prefix backend test    # 231 tes, tanpa database (pool diganti tiruan)
```
