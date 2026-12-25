// Migrasi otomatis & aman dijalankan berulang kali: menambah kolom/tabel baru bila belum ada.
const pool = require('./db');

async function columnInfo(table, column) {
  const [rows] = await pool.query(
    `SELECT DATA_TYPE, CHARACTER_MAXIMUM_LENGTH AS len FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows[0] || null;
}
async function tableExists(table) {
  const [rows] = await pool.query(
    'SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [table]);
  return rows.length > 0;
}
async function ensureColumn(table, column, ddl) {
  if (!(await columnInfo(table, column))) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN ${column} ${ddl}`);
    console.log(`  + kolom ${table}.${column} ditambahkan`);
  }
}

/** Mengubah kolom menjadi boleh NULL (tipe kolom dipertahankan apa adanya) */
async function makeNullable(table, column) {
  const [r] = await pool.query(
    `SELECT COLUMN_TYPE, IS_NULLABLE FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`, [table, column]);
  if (r[0] && r[0].IS_NULLABLE === 'NO') {
    await pool.query(`ALTER TABLE \`${table}\` MODIFY COLUMN \`${column}\` ${r[0].COLUMN_TYPE} NULL`);
    console.log(`  ~ ${table}.${column} diubah menjadi boleh NULL`);
  }
}

/** Jadwal bawaan dokter: Senin–Sabtu 09:00–17:00 */
async function seedDefaultSchedule(dokterId, db = pool) {
  const rows = [1, 2, 3, 4, 5, 6].map((hari) => [dokterId, hari, '09:00:00', '17:00:00']);
  await db.query('INSERT INTO jadwal_dokter (id_dokter, hari, jam_mulai, jam_selesai) VALUES ?', [rows]);
}

async function migrate() {
  // --- peran kasir (resepsionis) ---
  const roleKasir = await columnInfo('users', 'role');
  if (roleKasir && roleKasir.DATA_TYPE === 'enum') {
    await pool.query("ALTER TABLE users MODIFY COLUMN role ENUM('admin','dokter','pasien','kasir') NOT NULL DEFAULT 'pasien'");
  }
  // --- kolom dari versi sebelumnya ---
  await ensureColumn('users', 'alamat', 'VARCHAR(255) NULL');
  await ensureColumn('users', 'spesialisasi', 'VARCHAR(100) NULL');
  await ensureColumn('skincare_products', 'kategori', "VARCHAR(50) NOT NULL DEFAULT 'Lainnya'");
  await ensureColumn('transactions', 'harga_treatment', 'DECIMAL(12,2) NULL');
  await ensureColumn('transactions', 'harga_produk', 'DECIMAL(12,2) NULL');
  await ensureColumn('transactions', 'metode_bayar', "VARCHAR(20) NOT NULL DEFAULT 'Tunai'");

  // --- kolom baru (website pasien, jadwal, catatan dokter) ---
  await ensureColumn('treatments', 'deskripsi', 'TEXT NULL');
  await ensureColumn('treatments', 'manfaat', 'TEXT NULL');
  await ensureColumn('skincare_products', 'deskripsi', 'TEXT NULL');
  await ensureColumn('skincare_products', 'cara_pakai', 'TEXT NULL');
  await ensureColumn('skincare_products', 'komposisi', 'TEXT NULL');
  await ensureColumn('transactions', 'jam_mulai', 'TIME NULL');
  await ensureColumn('transactions', 'jam_selesai', 'TIME NULL');
  await ensureColumn('transactions', 'catatan', 'VARCHAR(255) NULL');
  await ensureColumn('transactions', 'catatan_dokter', 'TEXT NULL');
  await ensureColumn('transactions', 'sumber', "VARCHAR(10) NOT NULL DEFAULT 'admin'");

  // --- checkout tanpa akun (tamu) & pesanan produk ---
  await ensureColumn('users', 'tamu', 'TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn('transactions', 'nama_kontak', 'VARCHAR(100) NULL');
  await ensureColumn('transactions', 'hp_kontak', 'VARCHAR(20) NULL');
  await ensureColumn('transactions', 'alamat_kirim', 'VARCHAR(255) NULL');
  await ensureColumn('transactions', 'metode_ambil', 'VARCHAR(20) NULL');
  await ensureColumn('transactions', 'diingatkan_pada', 'DATETIME NULL'); // pengingat H-1
  await ensureColumn('transactions', 'ongkir', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await ensureColumn('transactions', 'wilayah_kirim', 'VARCHAR(50) NULL');
  await ensureColumn('transactions', 'kurir', 'VARCHAR(50) NULL');
  await ensureColumn('transactions', 'no_resi', 'VARCHAR(80) NULL');
  // --- voucher, poin, ulasan, ubah jadwal ---
  await ensureColumn('transactions', 'kode_voucher', 'VARCHAR(30) NULL');
  await ensureColumn('transactions', 'diskon', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await ensureColumn('transactions', 'poin_dipakai', 'INT NOT NULL DEFAULT 0');
  await ensureColumn('transactions', 'dijadwal_ulang_pada', 'DATETIME NULL');
  await pool.query(`CREATE TABLE IF NOT EXISTS vouchers (
    id_voucher     INT AUTO_INCREMENT PRIMARY KEY,
    kode           VARCHAR(30) NOT NULL UNIQUE,
    judul          VARCHAR(100) NOT NULL,
    tipe           VARCHAR(10) NOT NULL DEFAULT 'nominal',
    nilai          DECIMAL(12,2) NOT NULL,
    min_belanja    DECIMAL(12,2) NOT NULL DEFAULT 0,
    maks_potongan  DECIMAL(12,2) NOT NULL DEFAULT 0,
    kuota          INT NOT NULL DEFAULT 0,
    berlaku_sampai DATE NULL,
    aktif          TINYINT(1) NOT NULL DEFAULT 1
  ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS ulasan (
    id_ulasan      INT AUTO_INCREMENT PRIMARY KEY,
    id_transaction INT NOT NULL UNIQUE,
    id_treatment   INT NOT NULL,
    id_pasien      INT NOT NULL,
    bintang        TINYINT NOT NULL,
    komentar       VARCHAR(300) NULL,
    dibuat_pada    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ulasan_treatment (id_treatment)
  ) ENGINE=InnoDB`);
  // --- rekam perawatan, notifikasi, wishlist ---
  await pool.query(`CREATE TABLE IF NOT EXISTS rekam_perawatan (
    id_rekam          INT AUTO_INCREMENT PRIMARY KEY,
    id_transaction    INT NOT NULL UNIQUE,
    id_dokter         INT NOT NULL,
    keluhan           TEXT NULL,
    tindakan          TEXT NULL,
    anjuran           TEXT NULL,
    kontrol_berikutnya DATE NULL,
    diperbarui_pada   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS notifikasi (
    id_notif    INT AUTO_INCREMENT PRIMARY KEY,
    id_user     INT NOT NULL,
    judul       VARCHAR(100) NOT NULL,
    isi         VARCHAR(255) NOT NULL,
    tautan      VARCHAR(100) NULL,
    dibaca      TINYINT(1) NOT NULL DEFAULT 0,
    dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notif_user (id_user, dibaca)
  ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS wishlist (
    id_pasien   INT NOT NULL,
    id_product  INT NOT NULL,
    dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_pasien, id_product)
  ) ENGINE=InnoDB`);
  await makeNullable('transactions', 'id_treatment'); // pesanan produk tidak punya treatment
  await makeNullable('transactions', 'id_dokter');    // ... dan tidak punya dokter

  // --- pembayaran dipisah dari status pesanan ---
  const stBayarBaru = !(await columnInfo('transactions', 'status_bayar'));
  await ensureColumn('transactions', 'status_bayar', "VARCHAR(12) NOT NULL DEFAULT 'Belum Bayar'");
  if (stBayarBaru) {
    await pool.query("UPDATE transactions SET status_bayar = 'Lunas' WHERE status = 'Selesai'"); // data lama: Selesai = sudah dibayar
    console.log("  + transactions.status_bayar ditambahkan (transaksi Selesai ditandai Lunas)");
  }
  await ensureColumn('transactions', 'midtrans_order_id', 'VARCHAR(80) NULL');   // order id terakhir di Midtrans
  await ensureColumn('transactions', 'dibuat_pada', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP'); // untuk batas waktu bayar online
  await ensureColumn('transactions', 'kanal_bayar', 'VARCHAR(30) NULL');          // qris / bank_transfer / gopay / ...
  await ensureColumn('transactions', 'dibayar_pada', 'DATETIME NULL');
  await ensureColumn('transactions', 'uang_diterima', 'DECIMAL(12,2) NULL');      // tunai di kasir (untuk kembalian)
  // transaksi lama yang sudah Lunas: anggap dibayar pada tanggal transaksinya
  await pool.query("UPDATE transactions SET dibayar_pada = CONCAT(DATE(tanggal_transaksi), ' 12:00:00') WHERE status_bayar = 'Lunas' AND dibayar_pada IS NULL");
  // status: ENUM -> VARCHAR agar bisa memuat 'Diproses' & 'Dikirim' untuk pesanan produk
  const st = await columnInfo('transactions', 'status');
  if (st && st.DATA_TYPE === 'enum') {
    await pool.query("ALTER TABLE transactions MODIFY COLUMN status VARCHAR(20) NOT NULL DEFAULT 'Reservasi'");
    console.log('  ~ transactions.status diubah dari ENUM menjadi VARCHAR(20)');
  }
  // pesanan produk (tanpa treatment) yang masih 'Reservasi' -> 'Diproses'
  await pool.query("UPDATE transactions SET status = 'Diproses' WHERE id_treatment IS NULL AND status = 'Reservasi'");

  const pw = await columnInfo('users', 'password');
  if (pw && pw.len && pw.len < 255) {
    await pool.query('ALTER TABLE users MODIFY COLUMN password VARCHAR(255) NOT NULL');
    console.log('  ~ users.password diperpanjang menjadi VARCHAR(255)');
  }
  const kat = await columnInfo('treatments', 'kategori');
  if (kat && kat.DATA_TYPE === 'enum') {
    await pool.query("ALTER TABLE treatments MODIFY COLUMN kategori VARCHAR(50) NOT NULL DEFAULT 'Brightening'");
    console.log('  ~ treatments.kategori diubah dari ENUM menjadi VARCHAR(50)');
  }

  // --- tabel baru: jadwal praktik & hari libur dokter ---
  const jadwalBaru = !(await tableExists('jadwal_dokter'));
  await pool.query(`CREATE TABLE IF NOT EXISTS jadwal_dokter (
    id_jadwal   INT AUTO_INCREMENT PRIMARY KEY,
    id_dokter   INT NOT NULL,
    hari        TINYINT NOT NULL,          -- 0=Minggu, 1=Senin, ... 6=Sabtu
    jam_mulai   TIME NOT NULL,
    jam_selesai TIME NOT NULL,
    INDEX idx_jadwal_dokter (id_dokter, hari)
  ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS libur_dokter (
    id_libur   INT AUTO_INCREMENT PRIMARY KEY,
    id_dokter  INT NOT NULL,
    tanggal    DATE NOT NULL,
    keterangan VARCHAR(150) NULL,
    UNIQUE KEY uq_libur (id_dokter, tanggal)
  ) ENGINE=InnoDB`);
  if (jadwalBaru) {
    const [dokter] = await pool.query("SELECT id_user FROM users WHERE role = 'dokter'");
    for (const d of dokter) await seedDefaultSchedule(d.id_user);
    console.log(`  + tabel jadwal_dokter dibuat, jadwal bawaan Senin–Sabtu 09:00–17:00 untuk ${dokter.length} dokter`);
  }

  // index agar pengecekan bentrok & laporan cepat
  const [idx] = await pool.query(
    "SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transactions' AND INDEX_NAME = 'idx_trx_slot'");
  if (!idx.length) await pool.query('ALTER TABLE transactions ADD INDEX idx_trx_slot (id_dokter, tanggal_transaksi, jam_mulai)');

  // snapshot harga untuk transaksi lama
  await pool.query(
    `UPDATE transactions t JOIN treatments tr ON tr.id_treatment = t.id_treatment
        SET t.harga_treatment = tr.harga WHERE t.harga_treatment IS NULL`);
  await pool.query(
    `UPDATE transactions t JOIN skincare_products sp ON sp.id_product = t.id_product
        SET t.harga_produk = sp.harga WHERE t.harga_produk IS NULL AND t.id_product IS NOT NULL`);

  // --- tabel baru: log aktivitas admin ---
  await pool.query(`CREATE TABLE IF NOT EXISTS log_aktivitas (
    id_log     INT AUTO_INCREMENT PRIMARY KEY,
    id_user    INT NULL,
    nama_user  VARCHAR(100) NULL,
    aksi       VARCHAR(60) NOT NULL,
    keterangan VARCHAR(500) NULL,
    waktu      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_log_waktu (waktu)
  ) ENGINE=InnoDB`);

  // --- tabel baru: profil kulit & alergi pasien ---
  await pool.query(`CREATE TABLE IF NOT EXISTS profil_kulit_pasien (
    id_pasien       INT PRIMARY KEY,
    jenis_kulit     VARCHAR(50) NULL,
    alergi          TEXT NULL,
    catatan         TEXT NULL,
    diperbarui_oleh VARCHAR(100) NULL,
    diperbarui_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);

  // --- tabel baru: target omzet bulanan ---
  await pool.query(`CREATE TABLE IF NOT EXISTS target_bulanan (
    bulan           CHAR(7) PRIMARY KEY,
    target_omzet    DECIMAL(14,2) NOT NULL DEFAULT 0,
    diperbarui_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);

  // --- tabel baru: riwayat stok produk (masuk / keluar / opname) ---
  await pool.query(`CREATE TABLE IF NOT EXISTS riwayat_stok (
    id_riwayat   INT AUTO_INCREMENT PRIMARY KEY,
    id_product   INT NOT NULL,
    nama_produk  VARCHAR(150) NOT NULL,
    tipe         VARCHAR(10) NOT NULL,
    jumlah       INT NOT NULL,
    stok_sebelum INT NOT NULL,
    stok_sesudah INT NOT NULL,
    keterangan   VARCHAR(255) NULL,
    nama_user    VARCHAR(100) NULL,
    waktu        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_riwayat_stok_prod (id_product, waktu)
  ) ENGINE=InnoDB`);

  // --- tabel baru: FAQ klinik ---
  await pool.query(`CREATE TABLE IF NOT EXISTS faq (
    id_faq      INT AUTO_INCREMENT PRIMARY KEY,
    pertanyaan  VARCHAR(255) NOT NULL,
    jawaban     TEXT NOT NULL,
    urutan      INT NOT NULL DEFAULT 0,
    aktif       TINYINT(1) NOT NULL DEFAULT 1,
    dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);
  const [[faqCount]] = await pool.query('SELECT COUNT(*) AS n FROM faq');
  if (Number(faqCount.n) === 0) {
    const defaultFaq = [
      ['Bagaimana cara melakukan booking treatment?', 'Pilih menu Treatment atau klik tombol Booking di website, lalu pilih jenis perawatan, dokter, tanggal, dan jam yang tersedia. Sistem otomatis mencegah bentrok jadwal. Anda juga bisa booking maksimal 60 hari ke depan.', 1, 1],
      ['Kapan jam operasional Aesthetic Beauty Clinic?', 'Klinik buka setiap Senin – Sabtu pukul 09.00 – 17.00 WIB. Pada hari Minggu dan Hari Libur Nasional klinik tutup.', 2, 1],
      ['Metode pembayaran apa saja yang tersedia?', 'Anda dapat membayar secara online (QRIS, Virtual Account, e-wallet, atau kartu), transfer bank manual, atau langsung di kasir klinik (Tunai, Kartu Debit, maupun QRIS).', 3, 1],
      ['Apakah jadwal booking bisa dibatalkan?', 'Bisa, pembatalan mandiri dapat dilakukan hingga 2 jam sebelum jadwal treatment selama belum lunas. Untuk transaksi yang sudah dibayar/lunas, silakan hubungi admin klinik melalui WhatsApp.', 4, 1],
      ['Bagaimana cara membeli dan menerima produk skincare?', 'Pilih produk pada menu Skincare lalu lakukan pemesanan. Anda bisa memilih Ambil di Klinik atau Kirim ke Alamat dengan tarif ongkir tetap sesuai wilayah pengiriman.', 5, 1],
      ['Bagaimana cara melacak status booking atau pesanan?', 'Buka menu Lacak Pesanan di bagian atas website, lalu masukkan nomor invoice atau data kontak yang digunakan saat memesan.', 6, 1],
      ['Apakah ada promo atau poin member?', 'Ada! Kode voucher promo dapat dimasukkan saat booking atau checkout produk. Setiap belanja lunas Rp10.000 akan mendapatkan 1 poin member (1 poin bernilai potongan Rp500) yang bisa ditukar pada transaksi berikutnya.', 7, 1],
      ['Apakah saya bisa berkonsultasi sebelum memilih treatment?', 'Tentu. Anda dapat menggunakan fitur chat konsultasi di website untuk rekomendasi awal, atau berkonsultasi langsung dengan dokter berpengalaman saat berkunjung ke klinik.', 8, 1],
    ];
    await pool.query('INSERT INTO faq (pertanyaan, jawaban, urutan, aktif) VALUES ?', [defaultFaq]);
    console.log(`  + ${defaultFaq.length} FAQ bawaan ditambahkan`);
  }
}

module.exports = { migrate, seedDefaultSchedule };
