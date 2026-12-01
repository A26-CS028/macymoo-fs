# macymoo-fs

Repo Full Stack proyek macymoo (UMKM macyourmoo), Capstone Asah 2026, Tim A26-CS028.

## Fitur

Pembeli tidak perlu akun:

- Form pre-order di `/pesan`: empat menu dengan opsi seperti tingkat pedas, tambah keju, dan ayam dada atau paha, catatan per item, tanggal kirim paling cepat besok, diantar atau ambil sendiri. Form dilindungi Cloudflare Turnstile.
- Halaman status pesanan `/s/<token>`. Link-nya ikut di pesan WhatsApp, dan beranda menampilkan pita "Pesananmu" untuk paling banyak 3 pesanan yang pernah dikirim dari perangkat itu.
- MooBot, widget chat untuk pertanyaan soal menu, harga, dan aturan, dengan tombol WhatsApp dan Instagram Macyourmoo. Jawabannya dibuat di [macymoo-ai](https://github.com/A26-CS028/macymoo-ai).
- Ulasan lewat link di halaman status, berlaku 7 hari setelah pesanan selesai (`/ulasan/<token>`), lalu tampil setelah disetujui admin. Ada juga halaman Aturan Pemesanan, dan Kebijakan Privasi.

Dasbor admin di `/dapur`:

- Pesanan Masuk: konfirmasi, kirim tagihan (batas bayar 4 jam), catat DP, pelunasan, atau refund, invoice PDF beserta revisinya, jadwal ulang, batal, tandai terkirim dan selesai.
- Daftar Masak per tanggal, dengan label MooLabel dari catatan pembeli.
- MacLab untuk pesanan khusus: item bebas, bundling, bonus, dan beberapa tanggal kirim dalam satu pesanan.
- Rekap harian dan mingguan (omzet, dibayar bersih, tagihan belum terbayar, belum ditagih), bisa diunduh sebagai Excel.
- Kelola menu dan harga; pengaturan rekening bank, QRIS, nomor WhatsApp, dan tanggal tutup; moderasi ulasan dan anonimkan data pelanggan.
- Akun & Keamanan: ganti username, kata sandi, dan email pemulihan; lupa kata sandi lewat kode di email.
- Panduan Dasbor: video tur dan Buku Panduan PDF (`frontend/public/panduan/`).

## Isi repo

| Folder | Isi |
|---|---|
| `frontend/` | React (Vite, Tailwind), di-deploy ke Vercel |
| `backend/` | Express, migrasi Neon, di-deploy ke Vercel |
| `docs/` | `openapi.yaml` (kontrak API), `erd.md` |
| `mock/` | Server tiruan dari `openapi.yaml` untuk AI dan DS |

## Repo terkait

- [macymoo-ai](https://github.com/A26-CS028/macymoo-ai): FastAPI (MooLabel, MooBot), pelatihan model
- [macymoo-ds](https://github.com/A26-CS028/macymoo-ds): analisis data dan pembuat dataset MooLabel

## Deploy

| Bagian | URL |
|---|---|
| Frontend | https://macymoo-web.vercel.app |
| Backend (API) | https://macymoo-api.vercel.app/api/v1 |

Keduanya di-deploy otomatis dari branch `main` lewat integrasi Git Vercel (root directory `frontend/` dan `backend/`).

## Desain

Mockup Figma: https://www.figma.com/design/vvH3jTbLEcR6hImzu1KNv3/macyourmoo?node-id=115-1647

## Kontrak API

Kontrak API hanya diubah di `docs/openapi.yaml`. Setiap perubahan dikabari ke semua path (FS, AI, DS).

## Aturan kerja

- `main` dilindungi: kerja di branch `feat/...`, `fix/...`, `docs/...`.
- Pull request wajib di-review rekan satu path sebelum merge.
- `.env` tidak di-commit; nilai asli disimpan di environment variable Vercel.
- Tidak ada nama, HP, alamat, atau invoice asli di repo.

## Menjalankan lokal

Butuh Node.js 22 ke atas (backend memakai `node --env-file`, tes frontend memakai pola glob `node --test`) dan database PostgreSQL. Neon bisa dipakai; buat branch database sendiri untuk uji, jangan pakai database production.

### 1. Database

Jalankan migrasi berurutan, lalu seed menu contoh (opsional):

```bash
psql "$DATABASE_URL" -f backend/migrations/001_init.sql
psql "$DATABASE_URL" -f backend/migrations/002_recap_view.sql
psql "$DATABASE_URL" -f backend/migrations/003_admin_akun.sql
psql "$DATABASE_URL" -f backend/seeds/dev_seed.sql
```

Tanpa `psql`, isi file yang sama bisa ditempel di SQL Editor Neon. `001_init.sql` hanya untuk database kosong; `002`, `003`, dan seed aman dijalankan ulang.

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
| `AI_SERVICE_URL`, `AI_INTERNAL_SECRET` | Kosongkan bila MooLabel/MooBot tidak diuji. Bila diisi: `http://localhost:8000` (macymoo-ai lokal) dan secret yang sama dengan `INTERNAL_SECRET` di sana |
| `AI_TIMEOUT_MS` | Kosongkan (bawaan 3000 ms). Batas tunggu panggilan ke macymoo-ai; bila lewat, pesanan tetap tersimpan tanpa label MooLabel |
| `BLOB_READ_WRITE_TOKEN` | Hanya untuk unggah foto menu |
| `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Kosongkan: kode verifikasi admin dicetak di log backend. Untuk kirim email sungguhan, isi Gmail dan App Password Google |

`create-admin` membuat akun admin, atau mengganti kata sandinya bila username sudah ada. Username, kata sandi, dan email pemulihan berikutnya bisa diganti sendiri di dasbor (Akun & Keamanan).

### 3. Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

Vite meneruskan `/api` ke `http://localhost:3000`, jadi `VITE_API_URL` tidak perlu diisi. Tanpa `VITE_TURNSTILE_SITE_KEY`, mode dev memakai kunci uji Cloudflare. Halaman admin ada di `/dapur`.

`VITE_MOCK=true` di `frontend/.env` membuat endpoint yang ada di `src/api/mock.js` dijawab di browser tanpa backend (halaman pelanggan saja; login admin tetap butuh backend). Untuk server tiruan dari `openapi.yaml`, lihat `mock/README.md`.

### 4. Tes

```bash
npm --prefix backend test    # 195 tes, tanpa database (pool diganti tiruan)
npm --prefix frontend test   # 16 tes fungsi bantu
```
