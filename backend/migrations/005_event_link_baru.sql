-- 005_event_link_baru.sql: tombol "Buat link baru" (POST /admin/orders/{id}/new-link) dicatat di Riwayat pesanan.
--   link_renewed : token status diganti admin. Status pesanan tidak berubah (from_status = to_status).
--                  Token baru tidak disimpan di order_events supaya link aktif tidak terbaca dari riwayat.
-- Jalankan sebelum kode yang menulis link_renewed ter-deploy; tanpa migrasi ini tombol gagal (CHECK ditolak).
-- Aman dijalankan ulang.
BEGIN;

ALTER TABLE order_events DROP CONSTRAINT IF EXISTS order_events_event_type_check;
ALTER TABLE order_events ADD CONSTRAINT order_events_event_type_check
  CHECK (event_type IN ('order_created', 'confirmed', 'bill_sent', 'rescheduled', 'delivery_delivered',
                        'payment_recorded', 'cancelled', 'completed', 'link_renewed'));

-- Kalau nama CHECK lama berbeda, DROP di atas tidak menghapus apa-apa dan link_renewed tetap ditolak.
-- Gagalkan migrasi (ROLLBACK) daripada diam-diam menyisakan dua CHECK.
DO $$
BEGIN
  IF (SELECT count(*) FROM pg_constraint
       WHERE conrelid = 'order_events'::regclass AND contype = 'c'
         AND pg_get_constraintdef(oid) LIKE '%event_type%') <> 1 THEN
    RAISE EXCEPTION 'order_events punya lebih dari satu CHECK event_type; hapus constraint lama secara manual';
  END IF;
END $$;

COMMIT;
