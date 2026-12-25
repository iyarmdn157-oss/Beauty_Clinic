/**
 * ============================================================
 *  BEAUTY CLINIC & SKINCARE - BACKEND (Node.js + Express + MySQL)
 * ============================================================
 *  Struktur:
 *   config.js      konfigurasi & aturan booking
 *   db.js          koneksi pool mysql2
 *   helpers.js     hash password, token, validasi, helper tanggal
 *   queries.js     SELECT transaksi (JOIN) yang dipakai ulang
 *   migrate.js     menambah kolom/tabel baru otomatis
 *   scheduling.js  jadwal dokter, slot kosong, ANTI-BENTROK booking
 *   routes/
 *     auth.js      login & daftar            (publik)
 *     public.js    katalog & slot jam        (publik)
 *     patient.js   booking & profil pasien   (role pasien)
 *     doctor.js    janji, pasien, jadwal     (role dokter)
 *     kasir.js     kunjungan & pembayaran    (role kasir, admin)
 *     admin.js     master data, laporan, dst (role admin)
 * ============================================================
 */
const express = require('express');
const cors = require('cors');
const pool = require('./db');
const C = require('./config');
const { migrate } = require('./migrate');
const { HttpError, requireRole } = require('./helpers');

const app = express();
app.use(cors());
app.use(express.json({ limit: '4mb' })); // 4mb: upload foto dikirim sebagai base64

// Foto klinik (publik: lihat; admin: upload). Harus sebelum route yang dikunci peran.
const media = require('./routes/media');
app.use('/api/uploads', media.files);
app.use('/api/public/foto', media.publicRouter);
app.use('/api/admin/foto', requireRole('admin'), media.adminRouter);

// Profil dokter: dokter mengelola sendiri, pasien melihat. Harus sebelum /api/doctor dan /api/public.
const dokterProfil = require('./routes/dokterProfil');
app.use('/api/public/dokter-profil', dokterProfil.publicRouter);
app.use('/api/doctor/profil', requireRole('dokter'), dokterProfil.selfRouter);

// Lupa password lewat email (publik)
app.use('/api/pemulihan', require('./routes/lupaPassword'));

// Fitur tambahan (hanya menambah endpoint baru, tanpa mengubah route lama)
const tambahan = require('./routes/tambahan');
app.use('/api/public/faq', tambahan.faqPublicRouter);
app.use('/api/kasir-rekap', requireRole('kasir', 'admin'), tambahan.kasirRekapRouter);
app.use('/api/followup', requireRole('kasir', 'admin'), tambahan.followUpRouter);
app.use('/api/profil-kulit', requireRole('dokter', 'admin'), tambahan.profilKulitRouter);
app.use('/api/admin/target', requireRole('admin'), tambahan.targetRouter);
app.use('/api/admin/riwayat-stok', requireRole('admin'), tambahan.stokRouter);
app.use('/api/admin/faq', requireRole('admin'), tambahan.faqAdminRouter);

// Urutan penting: route publik dulu, lalu route yang dikunci per peran
app.use('/api', require('./routes/auth'));
app.use('/api/public', require('./routes/public'));
app.use('/api/patient', requireRole('pasien'), require('./routes/patient'));
app.use('/api/doctor', requireRole('dokter'), require('./routes/doctor'));
app.use('/api/kasir', requireRole('kasir', 'admin'), require('./routes/kasir'));
app.use('/api', requireRole('admin'), require('./routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Format JSON tidak valid' });
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Data sudah terdaftar (email/kode duplikat)' });
  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ message: 'Data tidak dapat dihapus karena masih dipakai pada data transaksi' });
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'Referensi data tidak valid' });
  console.error(err);
  res.status(500).json({ message: 'Terjadi kesalahan pada server: ' + err.message });
});

(async () => {
  try {
    await pool.query('SELECT 1');
    console.log(`Berhasil terhubung ke database ${C.db.database}!`);
    await migrate();
  } catch (err) {
    console.error('\nGagal menyiapkan database:', err.message);
    console.error('Pastikan MySQL di Laragon sudah START dan database', C.db.database, 'sudah dibuat.\n');
    process.exit(1);
  }
  app.listen(C.port, () => console.log(`Server Backend berjalan di http://localhost:${C.port}`));
  require('./jobs').startJobs();
})();
