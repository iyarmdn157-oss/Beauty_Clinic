// Endpoint untuk DOKTER yang login (role = dokter). Semua data otomatis dibatasi ke dokter itu sendiri.
const router = require('express').Router();
const pool = require('../db');
const { TX_SELECT, TX_ORDER_ASC, TX_ORDER_DESC } = require('../queries');
const { setTransactionStatus, getSchedule, saveSchedule, addLibur, deleteLibur } = require('../scheduling');
const { HttpError, int, isDate, text, todayLocal, addDays, monthStart } = require('../helpers');
const C = require('../config');

router.get('/dashboard', async (req, res) => {
  const me = req.auth.id;
  const today = todayLocal();
  const [[s]] = await pool.query(
    `SELECT
       COALESCE(SUM(DATE(tanggal_transaksi) = ? AND status <> 'Batal'), 0) AS hari_ini,
       COALESCE(SUM(DATE(tanggal_transaksi) = ? AND status = 'Reservasi'), 0) AS menunggu_hari_ini,
       COALESCE(SUM(DATE(tanggal_transaksi) > ? AND DATE(tanggal_transaksi) <= ? AND status = 'Reservasi'), 0) AS tujuh_hari,
       COALESCE(SUM(DATE(tanggal_transaksi) >= ? AND status = 'Selesai'), 0) AS selesai_bulan_ini,
       COUNT(DISTINCT CASE WHEN status <> 'Batal' THEN id_pasien END) AS total_pasien
     FROM transactions WHERE id_dokter = ?`,
    [today, today, today, addDays(today, 7), monthStart(), me]);

  const [todayList] = await pool.query(
    `${TX_SELECT} WHERE t.id_dokter = ? AND DATE(t.tanggal_transaksi) = ? AND t.status <> 'Batal' ORDER BY t.jam_mulai ASC, t.id_transaction ASC`, [me, today]);
  const [upcoming] = await pool.query(
    `${TX_SELECT} WHERE t.id_dokter = ? AND DATE(t.tanggal_transaksi) > ? AND t.status = 'Reservasi' ${TX_ORDER_ASC} LIMIT 6`, [me, today]);
  const schedule = await getSchedule(me);

  res.json({
    stats: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v)])),
    today, todayList, upcoming, ...schedule,
  });
});

// Daftar janji temu (filter tanggal & status)
router.get('/appointments', async (req, res) => {
  const from = text(req.query.from);
  const to = text(req.query.to);
  const status = text(req.query.status);
  if (from && !isDate(from)) throw new HttpError(400, 'Tanggal awal tidak valid');
  if (to && !isDate(to)) throw new HttpError(400, 'Tanggal akhir tidak valid');
  const where = ['t.id_dokter = ?'];
  const params = [req.auth.id];
  if (from) { where.push('DATE(t.tanggal_transaksi) >= ?'); params.push(from); }
  if (to) { where.push('DATE(t.tanggal_transaksi) <= ?'); params.push(to); }
  if (status && status !== 'Semua') {
    if (!C.STATUS_LIST.includes(status)) throw new HttpError(400, 'Status tidak valid');
    where.push('t.status = ?'); params.push(status);
  }
  const [rows] = await pool.query(`${TX_SELECT} WHERE ${where.join(' AND ')} ${from && !to ? TX_ORDER_ASC : TX_ORDER_DESC}`, params);
  res.json(rows);
});

// Dokter menandai Selesai / Batal dan menulis catatan medis
router.put('/appointments/:id', async (req, res) => {
  const status = text(req.body.status);
  const [[cur]] = await pool.query('SELECT status FROM transactions WHERE id_transaction = ? AND id_dokter = ?', [req.params.id, req.auth.id]);
  if (!cur) throw new HttpError(404, 'Janji temu tidak ditemukan');
  await setTransactionStatus(req.params.id, status || cur.status, {
    dokterId: req.auth.id,
    catatanDokter: req.body.catatan_dokter,
  });
  res.json({ message: 'Janji temu berhasil diperbarui' });
});

// Rekam perawatan (keluhan, tindakan, anjuran) per janji temu
async function janjiMilik(req) {
  const [[t]] = await pool.query('SELECT id_transaction, id_pasien, id_treatment, status, kode_invoice FROM transactions WHERE id_transaction = ? AND id_dokter = ?', [req.params.id, req.auth.id]);
  if (!t || !t.id_treatment) throw new HttpError(404, 'Janji temu tidak ditemukan');
  return t;
}
router.get('/appointments/:id/rekam', async (req, res) => {
  const t = await janjiMilik(req);
  const [[r]] = await pool.query('SELECT keluhan, tindakan, anjuran, kontrol_berikutnya FROM rekam_perawatan WHERE id_transaction = ?', [t.id_transaction]);
  res.json(r || { keluhan: '', tindakan: '', anjuran: '', kontrol_berikutnya: null });
});
router.put('/appointments/:id/rekam', async (req, res) => {
  const t = await janjiMilik(req);
  if (t.status === 'Batal') throw new HttpError(400, 'Janji yang dibatalkan tidak bisa diberi rekam perawatan.');
  const keluhan = text(req.body.keluhan).slice(0, 1000);
  const tindakan = text(req.body.tindakan).slice(0, 1000);
  const anjuran = text(req.body.anjuran).slice(0, 1000);
  if (!keluhan && !tindakan && !anjuran) throw new HttpError(400, 'Isi minimal salah satu: keluhan, tindakan, atau anjuran.');
  const kontrol = text(req.body.kontrol_berikutnya);
  if (kontrol && !isDate(kontrol)) throw new HttpError(400, 'Tanggal kontrol tidak valid');
  await pool.query(
    `INSERT INTO rekam_perawatan (id_transaction, id_dokter, keluhan, tindakan, anjuran, kontrol_berikutnya) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE keluhan = VALUES(keluhan), tindakan = VALUES(tindakan), anjuran = VALUES(anjuran), kontrol_berikutnya = VALUES(kontrol_berikutnya)`,
    [t.id_transaction, req.auth.id, keluhan || null, tindakan || null, anjuran || null, kontrol || null]);
  if (t.status === 'Selesai') await require('../notif').kirim(t.id_pasien, 'Rekam perawatan tersedia', `Dokter menambahkan rekam perawatan untuk ${t.kode_invoice}.`);
  res.json({ message: 'Rekam perawatan disimpan.' });
});

// Pasien yang pernah/akan ditangani dokter ini
router.get('/patients', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id_user, u.nama_lengkap, u.no_hp, u.email, u.alamat,
            COUNT(*) AS total_kunjungan,
            MAX(CASE WHEN t.status = 'Selesai' THEN DATE(t.tanggal_transaksi) END) AS kunjungan_terakhir,
            MIN(CASE WHEN t.status = 'Reservasi' AND DATE(t.tanggal_transaksi) >= ? THEN DATE(t.tanggal_transaksi) END) AS janji_berikutnya
     FROM transactions t JOIN users u ON u.id_user = t.id_pasien
     WHERE t.id_dokter = ? AND t.status <> 'Batal'
     GROUP BY u.id_user, u.nama_lengkap, u.no_hp, u.email, u.alamat
     ORDER BY u.nama_lengkap`, [todayLocal(), req.auth.id]);
  res.json(rows);
});

router.get('/patients/:id/history', async (req, res) => {
  const [rows] = await pool.query(`${TX_SELECT} WHERE t.id_dokter = ? AND t.id_pasien = ? ${TX_ORDER_DESC}`, [req.auth.id, req.params.id]);
  res.json(rows);
});

// Jadwal praktik & hari libur milik dokter ini
router.get('/schedule', async (req, res) => res.json(await getSchedule(req.auth.id)));
router.put('/schedule', async (req, res) => {
  const { conflicts } = await saveSchedule(req.auth.id, req.body.jadwal);
  res.json({ message: 'Jadwal praktik berhasil disimpan', conflicts });
});
router.post('/schedule/libur', async (req, res) => {
  await addLibur(req.auth.id, text(req.body.tanggal), req.body.keterangan);
  res.status(201).json({ message: 'Hari libur ditambahkan' });
});
router.delete('/schedule/libur/:id', async (req, res) => {
  await deleteLibur(req.auth.id, int(req.params.id, 'ID', { min: 1 }));
  res.json({ message: 'Hari libur dihapus' });
});

module.exports = router;
