-- =====================================================================
--  BEAUTY CLINIC & SKINCARE - UPGRADE DATABASE LAMA (data tidak hilang)
--  Jalankan SEKALI di phpMyAdmin: pilih database beauty_clinic ->
--  tab SQL -> tempel seluruh isi file ini -> Go.
--
--  Cocok untuk database dari versi PERTAMA maupun KEDUA (website pasien).
--  Jika Anda pernah menjalankan server.js versi baru, sebagian kolom sudah
--  otomatis dibuat -> perintah ALTER yang bentrok akan menampilkan
--  "Duplicate column name". Itu aman: lewati/hapus baris tersebut.
-- =====================================================================
USE beauty_clinic;

-- 1. USERS
ALTER TABLE users
  ADD COLUMN alamat       VARCHAR(255) NULL AFTER no_hp,
  ADD COLUMN spesialisasi VARCHAR(100) NULL AFTER alamat,
  MODIFY COLUMN password  VARCHAR(255) NOT NULL;

-- 2. TREATMENTS: kategori bebas + deskripsi untuk website pasien
ALTER TABLE treatments
  MODIFY COLUMN kategori VARCHAR(50) NOT NULL DEFAULT 'Brightening',
  ADD COLUMN deskripsi TEXT NULL,
  ADD COLUMN manfaat   TEXT NULL;

-- 3. SKINCARE_PRODUCTS
ALTER TABLE skincare_products
  ADD COLUMN kategori   VARCHAR(50) NOT NULL DEFAULT 'Lainnya' AFTER nama_produk,
  ADD COLUMN deskripsi  TEXT NULL,
  ADD COLUMN cara_pakai TEXT NULL,
  ADD COLUMN komposisi  TEXT NULL;

-- 4. TRANSACTIONS: snapshot harga, metode bayar, JAM booking, catatan
ALTER TABLE transactions
  ADD COLUMN jam_mulai       TIME NULL AFTER tanggal_transaksi,
  ADD COLUMN jam_selesai     TIME NULL AFTER jam_mulai,
  ADD COLUMN harga_treatment DECIMAL(12,2) NULL AFTER jam_selesai,
  ADD COLUMN harga_produk    DECIMAL(12,2) NULL AFTER harga_treatment,
  ADD COLUMN metode_bayar    VARCHAR(20) NOT NULL DEFAULT 'Tunai' AFTER total_bayar,
  ADD COLUMN catatan         VARCHAR(255) NULL,
  ADD COLUMN catatan_dokter  TEXT NULL,
  ADD COLUMN sumber          VARCHAR(10) NOT NULL DEFAULT 'admin',
  ADD INDEX idx_trx_tanggal (tanggal_transaksi),
  ADD INDEX idx_trx_status (status),
  ADD INDEX idx_trx_slot (id_dokter, tanggal_transaksi, jam_mulai);

-- 5. TABEL BARU: jadwal praktik & libur dokter
CREATE TABLE IF NOT EXISTS jadwal_dokter (
  id_jadwal   INT AUTO_INCREMENT PRIMARY KEY,
  id_dokter   INT NOT NULL,
  hari        TINYINT NOT NULL,          -- 0=Minggu, 1=Senin, ... 6=Sabtu
  jam_mulai   TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  INDEX idx_jadwal_dokter (id_dokter, hari)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS libur_dokter (
  id_libur   INT AUTO_INCREMENT PRIMARY KEY,
  id_dokter  INT NOT NULL,
  tanggal    DATE NOT NULL,
  keterangan VARCHAR(150) NULL,
  UNIQUE KEY uq_libur (id_dokter, tanggal)
) ENGINE=InnoDB;

-- 6. Jadwal bawaan Senin-Sabtu 09:00-17:00 untuk dokter yang belum punya jadwal
INSERT INTO jadwal_dokter (id_dokter, hari, jam_mulai, jam_selesai)
SELECT u.id_user, d.hari, '09:00:00', '17:00:00'
FROM users u JOIN (SELECT 1 AS hari UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6) d
WHERE u.role = 'dokter'
  AND NOT EXISTS (SELECT 1 FROM jadwal_dokter j WHERE j.id_dokter = u.id_user);

-- 7. Snapshot harga untuk transaksi lama
UPDATE transactions t JOIN treatments tr ON tr.id_treatment = t.id_treatment
   SET t.harga_treatment = tr.harga WHERE t.harga_treatment IS NULL;
UPDATE transactions t JOIN skincare_products sp ON sp.id_product = t.id_product
   SET t.harga_produk = sp.harga WHERE t.harga_produk IS NULL AND t.id_product IS NOT NULL;

-- 8. (Opsional) rapikan kategori produk lama sesuai nama
UPDATE skincare_products SET kategori = 'Serum'       WHERE kategori = 'Lainnya' AND nama_produk LIKE '%serum%';
UPDATE skincare_products SET kategori = 'Sunscreen'   WHERE kategori = 'Lainnya' AND (nama_produk LIKE '%sunscreen%' OR nama_produk LIKE '%spf%');
UPDATE skincare_products SET kategori = 'Cleanser'    WHERE kategori = 'Lainnya' AND (nama_produk LIKE '%cleanser%' OR nama_produk LIKE '%facial wash%');
UPDATE skincare_products SET kategori = 'Toner'       WHERE kategori = 'Lainnya' AND nama_produk LIKE '%toner%';
UPDATE skincare_products SET kategori = 'Moisturizer' WHERE kategori = 'Lainnya' AND (nama_produk LIKE '%moisturizer%' OR nama_produk LIKE '%cream%');
UPDATE skincare_products SET kategori = 'Masker'      WHERE kategori = 'Lainnya' AND nama_produk LIKE '%mask%';
