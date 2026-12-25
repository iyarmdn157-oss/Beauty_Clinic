-- =====================================================================
--  UPGRADE 4: PEMBAYARAN DIPISAH DARI STATUS PESANAN
--  - transactions.status_bayar  : 'Belum Bayar' / 'Lunas'
--  - transactions.status        : ENUM -> VARCHAR agar muat 'Diproses' & 'Dikirim' (pesanan produk)
--  Jalankan SEKALI di phpMyAdmin (pilih database beauty_clinic -> tab SQL).
--  Opsional: server.js menjalankan perubahan ini otomatis saat start.
-- =====================================================================
USE beauty_clinic;

ALTER TABLE transactions
  MODIFY COLUMN status VARCHAR(20) NOT NULL DEFAULT 'Reservasi',
  ADD COLUMN status_bayar VARCHAR(12) NOT NULL DEFAULT 'Belum Bayar';

-- data lama: transaksi Selesai dianggap sudah dibayar
UPDATE transactions SET status_bayar = 'Lunas' WHERE status = 'Selesai';
-- pesanan produk (tanpa treatment) yang statusnya masih 'Reservasi' -> 'Diproses'
UPDATE transactions SET status = 'Diproses' WHERE id_treatment IS NULL AND status = 'Reservasi';
