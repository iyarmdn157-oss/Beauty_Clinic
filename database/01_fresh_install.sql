-- =====================================================================
--  BEAUTY CLINIC & SKINCARE - INSTALASI BARU (database kosong)
--  Jalankan di phpMyAdmin (tab SQL) HANYA jika Anda belum punya database
--  beauty_clinic atau ingin mengulang dari nol (SEMUA DATA LAMA DIHAPUS).
--  Jika database lama sudah ada, gunakan 02_upgrade_existing.sql.
-- =====================================================================
CREATE DATABASE IF NOT EXISTS beauty_clinic CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE beauty_clinic;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS libur_dokter;
DROP TABLE IF EXISTS jadwal_dokter;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS skincare_products;
DROP TABLE IF EXISTS treatments;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. USERS (admin, dokter, pasien)
CREATE TABLE users (
  id_user       INT AUTO_INCREMENT PRIMARY KEY,
  nama_lengkap  VARCHAR(100) NOT NULL,
  email         VARCHAR(100) NOT NULL UNIQUE,
  password      VARCHAR(255) NOT NULL,
  no_hp         VARCHAR(20)  NULL,
  alamat        VARCHAR(255) NULL,
  spesialisasi  VARCHAR(100) NULL,
  role          ENUM('admin','dokter','pasien','kasir') NOT NULL DEFAULT 'pasien',
  tamu          TINYINT(1) NOT NULL DEFAULT 0   -- BARU: 1 = akun tamu (checkout tanpa daftar), tidak bisa login
) ENGINE=InnoDB;

-- 2. TREATMENTS
CREATE TABLE treatments (
  id_treatment   INT AUTO_INCREMENT PRIMARY KEY,
  nama_treatment VARCHAR(100) NOT NULL,
  kategori       VARCHAR(50)  NOT NULL DEFAULT 'Brightening',
  durasi_menit   INT NOT NULL DEFAULT 60,
  harga          DECIMAL(12,2) NOT NULL DEFAULT 0,
  deskripsi      TEXT NULL,          -- BARU: tampil di website pasien
  manfaat        TEXT NULL           -- BARU: satu manfaat per baris
) ENGINE=InnoDB;

-- 3. SKINCARE PRODUCTS
CREATE TABLE skincare_products (
  id_product  INT AUTO_INCREMENT PRIMARY KEY,
  nama_produk VARCHAR(100) NOT NULL,
  kategori    VARCHAR(50)  NOT NULL DEFAULT 'Lainnya',
  stok        INT NOT NULL DEFAULT 0,
  harga       DECIMAL(12,2) NOT NULL DEFAULT 0,
  deskripsi   TEXT NULL,             -- BARU
  cara_pakai  TEXT NULL,             -- BARU
  komposisi   TEXT NULL              -- BARU
) ENGINE=InnoDB;

-- 4. TRANSACTIONS (relasi ke users x2, treatments, skincare_products)
CREATE TABLE transactions (
  id_transaction    INT AUTO_INCREMENT PRIMARY KEY,
  kode_invoice      VARCHAR(40) NOT NULL UNIQUE,
  id_pasien         INT NOT NULL,
  id_dokter         INT NULL,        -- NULL untuk pesanan produk saja
  id_treatment      INT NULL,        -- NULL untuk pesanan produk saja
  id_product        INT NULL,
  qty_product       INT NOT NULL DEFAULT 0,
  tanggal_transaksi DATE NOT NULL,
  jam_mulai         TIME NULL,       -- BARU: jam booking
  jam_selesai       TIME NULL,       -- BARU: jam mulai + durasi treatment
  harga_treatment   DECIMAL(12,2) NULL,
  harga_produk      DECIMAL(12,2) NULL,
  total_bayar       DECIMAL(12,2) NOT NULL DEFAULT 0,
  metode_bayar      VARCHAR(20) NOT NULL DEFAULT 'Tunai',
  -- status booking treatment: Reservasi / Selesai / Batal
  -- status pesanan produk   : Diproses / Dikirim / Selesai / Batal
  status            VARCHAR(20) NOT NULL DEFAULT 'Reservasi',
  status_bayar      VARCHAR(12) NOT NULL DEFAULT 'Belum Bayar',  -- 'Belum Bayar' / 'Lunas' (terpisah dari status pesanan)
  catatan           VARCHAR(255) NULL,   -- BARU: catatan dari pasien saat booking
  catatan_dokter    TEXT NULL,           -- BARU: catatan medis dari dokter
  sumber            VARCHAR(10) NOT NULL DEFAULT 'admin',  -- BARU: 'admin' atau 'online'
  nama_kontak       VARCHAR(100) NULL,   -- BARU: data diri pemesan (checkout tanpa akun)
  hp_kontak         VARCHAR(20) NULL,
  alamat_kirim      VARCHAR(255) NULL,
  metode_ambil      VARCHAR(20) NULL,    -- 'Ambil di klinik' / 'Kirim ke alamat'
  CONSTRAINT fk_trx_pasien    FOREIGN KEY (id_pasien)    REFERENCES users(id_user),
  CONSTRAINT fk_trx_dokter    FOREIGN KEY (id_dokter)    REFERENCES users(id_user),
  CONSTRAINT fk_trx_treatment FOREIGN KEY (id_treatment) REFERENCES treatments(id_treatment),
  CONSTRAINT fk_trx_product   FOREIGN KEY (id_product)   REFERENCES skincare_products(id_product),
  INDEX idx_trx_tanggal (tanggal_transaksi),
  INDEX idx_trx_status (status),
  INDEX idx_trx_slot (id_dokter, tanggal_transaksi, jam_mulai)
) ENGINE=InnoDB;

-- 5. JADWAL_DOKTER (BARU) - jam praktik mingguan. hari: 0=Minggu, 1=Senin, ... 6=Sabtu
CREATE TABLE jadwal_dokter (
  id_jadwal   INT AUTO_INCREMENT PRIMARY KEY,
  id_dokter   INT NOT NULL,
  hari        TINYINT NOT NULL,
  jam_mulai   TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  INDEX idx_jadwal_dokter (id_dokter, hari)
) ENGINE=InnoDB;

-- 6. LIBUR_DOKTER (BARU) - tanggal tertentu dokter tidak praktik (cuti/izin)
CREATE TABLE libur_dokter (
  id_libur   INT AUTO_INCREMENT PRIMARY KEY,
  id_dokter  INT NOT NULL,
  tanggal    DATE NOT NULL,
  keterangan VARCHAR(150) NULL,
  UNIQUE KEY uq_libur (id_dokter, tanggal)
) ENGINE=InnoDB;

-- ===================== DATA CONTOH =====================
INSERT INTO users (nama_lengkap, email, password, no_hp, alamat, spesialisasi, role) VALUES
('Administrator',          'admin@clinic.com',   'admin123', '081200000001', 'Serang, Banten', NULL, 'admin'),
('dr. Amelia Putri, Sp.KK','amelia@clinic.com',  '123456',   '081200000010', NULL, 'Dermatologi & Venereologi', 'dokter'),
('dr. Raka Pratama',       'raka@clinic.com',    '123456',   '081200000011', NULL, 'Estetika Medis',            'dokter'),
('dr. Nadia Safitri',      'nadia@clinic.com',   '123456',   '081200000012', NULL, 'Anti-Aging',                'dokter'),
('Siti Aisyah',            'siti@mail.com',      '123456',   '081300000001', 'Cilegon, Banten',  NULL, 'pasien'),
('Dewi Lestari',           'dewi@mail.com',      '123456',   '081300000002', 'Serang, Banten',   NULL, 'pasien'),
('Putri Maharani',         'putri@mail.com',     '123456',   '081300000003', 'Tangerang',        NULL, 'pasien'),
('Rina Kartika',           'rina@mail.com',      '123456',   '081300000004', 'Pandeglang',       NULL, 'pasien'),
('Anisa Rahma',            'anisa@mail.com',     '123456',   '081300000005', 'Serang, Banten',   NULL, 'pasien'),
('Maya Salsabila',         'maya@mail.com',      '123456',   '081300000006', 'Cilegon, Banten',  NULL, 'pasien');

INSERT INTO treatments (nama_treatment, kategori, durasi_menit, harga, deskripsi, manfaat) VALUES
('Facial Brightening Glow','Brightening',60,350000,
 'Facial intensif dengan kombinasi vitamin C dan serum pencerah untuk mengembalikan kecerahan alami kulit yang tampak kusam.',
 'Mencerahkan kulit kusam\nMeratakan warna kulit\nMemberi hidrasi dan kilau sehat\nAman untuk semua jenis kulit'),
('Pico Laser Pigmentasi','Brightening',45,1500000,
 'Laser pico-second untuk memecah pigmen penyebab flek hitam dan melasma tanpa merusak jaringan di sekitarnya.',
 'Memudarkan flek hitam dan melasma\nMerangsang kolagen baru\nDowntime minimal\nHasil terlihat bertahap'),
('Acne Peeling Salicylic','Acne Care',45,450000,
 'Chemical peeling dengan salicylic acid untuk membersihkan pori, mengurangi jerawat aktif, dan menyamarkan bekasnya.',
 'Mengurangi jerawat aktif\nMembersihkan pori tersumbat\nMengontrol minyak berlebih\nMenyamarkan bekas jerawat'),
('Deep Cleansing Acne Facial','Acne Care',60,300000,
 'Pembersihan mendalam dengan ekstraksi komedo, masker anti-bakteri, dan serum penenang untuk kulit berjerawat.',
 'Mengangkat komedo dan kotoran\nMenenangkan kemerahan\nMencegah jerawat baru'),
('Botox Anti-Wrinkle','Anti-Aging',30,2500000,
 'Injeksi botulinum toxin oleh dokter untuk melemaskan otot penyebab kerutan dinamis di dahi dan sekitar mata.',
 'Menghaluskan garis halus dan kerutan\nWajah tampak lebih segar\nProses cepat sekitar 30 menit\nDitangani langsung oleh dokter'),
('Radiofrequency Lifting','Anti-Aging',60,1800000,
 'Teknologi radiofrequency untuk mengencangkan kulit dengan merangsang produksi kolagen secara non-invasif.',
 'Mengencangkan kulit wajah\nMengurangi kendur\nTanpa operasi dan tanpa jarum'),
('Hydrafacial Premium','Hydration',75,900000,
 'Perawatan multi-langkah: cleansing, eksfoliasi lembut, ekstraksi, dan infus serum hidrasi dalam satu sesi.',
 'Melembapkan secara intensif\nMembersihkan pori\nKulit lembut dan bercahaya seketika'),
('Mesotherapy Hydrating','Hydration',45,750000,
 'Pemberian cocktail hyaluronic acid dan vitamin langsung ke lapisan kulit untuk hidrasi dari dalam.',
 'Hidrasi mendalam\nMeningkatkan elastisitas kulit\nMembuat kulit tampak plump');

INSERT INTO skincare_products (nama_produk, kategori, stok, harga, deskripsi, cara_pakai, komposisi) VALUES
('Gentle Foaming Cleanser 100ml','Cleanser',25,95000,
 'Pembersih wajah berbusa lembut yang mengangkat kotoran dan minyak tanpa membuat kulit terasa kering.',
 'Pakai pagi dan malam. Pijat lembut pada wajah basah selama 30 detik, bilas dengan air.',
 'Amino acid surfactant, glycerin, panthenol, centella asiatica'),
('Hydrating Toner 150ml','Toner',18,120000,
 'Toner pelembap untuk menyeimbangkan pH kulit dan menyiapkan kulit menerima serum.',
 'Tuang pada kapas atau telapak tangan, tepuk lembut ke seluruh wajah setelah cuci muka.',
 'Hyaluronic acid, beta-glucan, aloe vera'),
('Vitamin C Brightening Serum','Serum',4,285000,
 'Serum antioksidan dengan vitamin C stabil untuk mencerahkan dan meratakan warna kulit.',
 'Teteskan 3-4 tetes pada wajah bersih, pagi hari. Wajib diikuti sunscreen.',
 'Ascorbyl glucoside 10%, ferulic acid, vitamin E'),
('Niacinamide 10% Serum','Serum',9,175000,
 'Serum untuk mengontrol minyak, mengecilkan tampilan pori, dan menyamarkan bekas jerawat.',
 'Gunakan pagi atau malam setelah toner, 2-3 tetes ke seluruh wajah.',
 'Niacinamide 10%, zinc PCA, panthenol'),
('Ceramide Barrier Moisturizer','Moisturizer',12,210000,
 'Pelembap yang memperkuat skin barrier dan mengunci kelembapan hingga 24 jam.',
 'Oleskan secukupnya pagi dan malam sebagai langkah terakhir skincare.',
 'Ceramide NP, cholesterol, squalane, shea butter'),
('Daily Sunscreen SPF 50 PA++++','Sunscreen',3,165000,
 'Tabir surya ringan tanpa white-cast untuk perlindungan UVA/UVB harian.',
 'Oleskan 2 ruas jari ke wajah dan leher setiap pagi, ulangi tiap 3-4 jam bila di luar ruangan.',
 'Zinc oxide, tinosorb S, niacinamide'),
('Clay Detox Mask','Masker',0,130000,
 'Masker clay untuk menyerap minyak berlebih dan membersihkan pori secara mendalam.',
 'Gunakan 1-2 kali seminggu, diamkan 10 menit lalu bilas.',
 'Kaolin clay, bentonite, green tea extract'),
('Retinol Night Cream','Moisturizer',7,320000,
 'Krim malam retinol untuk membantu memperbaiki tekstur dan tanda penuaan dini.',
 'Gunakan malam hari 2-3 kali seminggu, tingkatkan bertahap. Hindari area mata.',
 'Retinol 0.3%, peptide, hyaluronic acid');

-- Jadwal praktik bawaan: Senin-Sabtu 09:00-17:00 untuk setiap dokter
INSERT INTO jadwal_dokter (id_dokter, hari, jam_mulai, jam_selesai)
SELECT u.id_user, d.hari, '09:00:00', '17:00:00'
FROM users u JOIN (SELECT 1 AS hari UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6) d
WHERE u.role = 'dokter';

-- Transaksi contoh (tanggal relatif terhadap hari ini agar grafik dashboard selalu terisi)
INSERT INTO transactions
(kode_invoice,id_pasien,id_dokter,id_treatment,id_product,qty_product,tanggal_transaksi,jam_mulai,jam_selesai,harga_treatment,harga_produk,total_bayar,metode_bayar,status,sumber) VALUES
('INV-DEMO-0001',5,2,1,3,1, CURDATE() - INTERVAL 150 DAY,'10:00','11:00', 350000,285000, 635000,'Transfer','Selesai','admin'),
('INV-DEMO-0002',6,3,5,NULL,0, CURDATE() - INTERVAL 120 DAY,'11:00','11:30',2500000,NULL,2500000,'Debit','Selesai','admin'),
('INV-DEMO-0003',7,2,3,4,2, CURDATE() - INTERVAL 95 DAY,'13:00','13:45', 450000,175000, 800000,'QRIS','Selesai','admin'),
('INV-DEMO-0004',8,4,6,NULL,0, CURDATE() - INTERVAL 75 DAY,'14:00','15:00',1800000,NULL,1800000,'Transfer','Selesai','admin'),
('INV-DEMO-0005',9,3,7,2,1, CURDATE() - INTERVAL 55 DAY,'09:00','10:15', 900000,120000,1020000,'Tunai','Selesai','admin'),
('INV-DEMO-0006',10,2,2,NULL,0, CURDATE() - INTERVAL 40 DAY,'15:00','15:45',1500000,NULL,1500000,'Debit','Selesai','admin'),
('INV-DEMO-0007',5,4,8,5,1, CURDATE() - INTERVAL 28 DAY,'10:30','11:15', 750000,210000, 960000,'QRIS','Selesai','admin'),
('INV-DEMO-0008',6,2,4,1,2, CURDATE() - INTERVAL 20 DAY,'09:00','10:00', 300000, 95000, 490000,'Tunai','Selesai','admin'),
('INV-DEMO-0009',7,3,1,6,1, CURDATE() - INTERVAL 12 DAY,'13:30','14:30', 350000,165000, 515000,'Transfer','Selesai','admin'),
('INV-DEMO-0010',8,4,5,NULL,0, CURDATE() - INTERVAL 6 DAY,'10:00','10:30',2500000,NULL,2500000,'Debit','Selesai','admin'),
('INV-DEMO-0011',9,2,3,NULL,0, CURDATE() - INTERVAL 3 DAY,'11:00','11:45', 450000,NULL, 450000,'QRIS','Batal','online'),
('INV-DEMO-0012',10,3,7,8,1, CURDATE() - INTERVAL 1 DAY,'14:00','15:15', 900000,320000,1220000,'Transfer','Selesai','online'),
('INV-DEMO-0013',5,2,2,NULL,0, CURDATE() + INTERVAL 2 DAY,'10:00','10:45',1500000,NULL,1500000,'Tunai','Reservasi','online'),
('INV-DEMO-0014',6,4,6,3,1, CURDATE() + INTERVAL 3 DAY,'13:00','14:00',1800000,285000,2085000,'Tunai','Reservasi','online');

-- Transaksi demo yang sudah Selesai = sudah dibayar; yang akan datang sengaja belum dibayar
UPDATE transactions SET status_bayar = 'Lunas' WHERE status = 'Selesai';
