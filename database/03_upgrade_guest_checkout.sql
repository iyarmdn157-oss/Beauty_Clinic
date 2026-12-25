-- =====================================================================
--  UPGRADE 3: CHECKOUT TANPA AKUN (tamu) + PESANAN PRODUK
--  Untuk database yang SUDAH memakai versi website pasien (kolom jam_mulai dst. sudah ada).
--  Jalankan SEKALI di phpMyAdmin (pilih database beauty_clinic -> tab SQL).
--
--  Catatan: server.js juga menjalankan perubahan ini otomatis saat start, jadi file ini
--  opsional. Jika server sudah pernah dijalankan, kolom di bawah sudah ada ("Duplicate column").
--  Penyesuaian tipe kolom id_dokter/id_treatment: samakan dengan tipe aslinya (INT).
-- =====================================================================
USE beauty_clinic;

ALTER TABLE users
  ADD COLUMN tamu TINYINT(1) NOT NULL DEFAULT 0;     -- 1 = akun tamu (checkout tanpa daftar)

ALTER TABLE transactions
  ADD COLUMN nama_kontak  VARCHAR(100) NULL,         -- data diri pemesan
  ADD COLUMN hp_kontak    VARCHAR(20)  NULL,
  ADD COLUMN alamat_kirim VARCHAR(255) NULL,
  ADD COLUMN metode_ambil VARCHAR(20)  NULL,         -- 'Ambil di klinik' / 'Kirim ke alamat'
  MODIFY COLUMN id_dokter    INT NULL,               -- pesanan produk tidak punya dokter
  MODIFY COLUMN id_treatment INT NULL;               -- ... dan tidak punya treatment
