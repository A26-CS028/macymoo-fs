-- 004_menu_hapus.sql: hapus menu tambahan lewat soft delete.
--   deleted_at : diisi saat menu dihapus. Baris tidak dibuang karena order_items dan menu_options
--                mereferensikannya, dan pesanan lama masih perlu nama menunya.
--   is_core    : 4 menu bawaan (Mackster, Nutrimac, Wraphoria, Mac Bites). Server menolak menghapusnya.
ALTER TABLE menus
  ADD COLUMN IF NOT EXISTS is_core    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Empat menu dengan id terkecil = menu bawaan. Hanya jalan bila belum ada yang ditandai,
-- jadi aman diulang setelah menu tambahan dibuat.
UPDATE menus SET is_core = true
 WHERE id IN (SELECT id FROM menus ORDER BY id LIMIT 4)
   AND NOT EXISTS (SELECT 1 FROM menus WHERE is_core);
