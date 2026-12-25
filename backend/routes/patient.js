// Endpoint untuk PASIEN yang sudah login (role = pasien)
const router = require('express').Router();
const pool = require('../db');
const C = require('../config');
const { TX_SELECT, TX_ORDER_DESC } = require('../queries');
const { createBooking, setTransactionStatus, reschedulePatient, buildAvailability } = require('../scheduling');
const { saldoPoin, hitungPotongan } = require('../promo');
const { HttpError, hashPassword, int, need, text, isDate } = require('../helpers');

router.get('/bookings', async (req, res) => {
  const [rows] = await pool.query(`${TX_SELECT} WHERE t.id_pasien = ? ${TX_ORDER_DESC}`, [req.auth.id]);
  const [ulasan] = await pool.query('SELECT id_transaction, bintang FROM ulasan WHERE id_pasien = ?', [req.auth.id]);
  const [rekam] = await pool.query(
    `SELECT r.id_transaction, r.keluhan, r.tindakan, r.anjuran, r.kontrol_berikutnya FROM rekam_perawatan r
     JOIN transactions t ON t.id_transaction = r.id_transaction WHERE t.id_pasien = ? AND t.status = 'Selesai'`, [req.auth.id]);
  res.json(rows.map((r) => ({
    ...r, bintang: ulasan.find((u) => u.id_transaction === r.id_transaction)?.bintang || null,
    rekam: rekam.find((x) => x.id_transaction === r.id_transaction) || null,
  })));
});

router.post('/bookings', async (req, res) => {
  const b = req.body;
  const tanggal = text(b.tanggal);
  if (!isDate(tanggal)) throw new HttpError(400, 'Tanggal booking wajib dipilih');
  const trx = await createBooking({
    idPasien: req.auth.id, // selalu akun yang sedang login
    idDokter: int(b.id_dokter, 'Dokter', { min: 1 }),
    idTreatment: int(b.id_treatment, 'Treatment', { min: 1 }),
    idProduct: b.id_product ? int(b.id_product, 'Produk', { min: 1 }) : null,
    qty: b.qty_product,
    tanggal, jamMulai: text(b.jam_mulai),
    status: 'Reservasi', metode: C.PAYMENT_LIST.includes(b.metode_bayar) ? b.metode_bayar : 'Tunai', statusBayar: 'Belum Bayar',
    catatan: b.catatan, sumber: 'online',
  }, { allowPast: false });
  res.status(201).json({ message: 'Booking berhasil! Silakan datang sesuai jadwal.', transaction: trx });
});

router.put('/bookings/:id/cancel', async (req, res) => {
  await setTransactionStatus(req.params.id, 'Batal', { pasienId: req.auth.id, patientCancel: true });
  res.json({ message: 'Booking berhasil dibatalkan. Jam tersebut kini tersedia kembali.' });
});

// Konfirmasi pesanan skincare telah diterima oleh pelanggan (Dikirim + Lunas -> Selesai)
router.put('/orders/:id/diterima', async (req, res) => {
  const id = int(req.params.id, 'ID pesanan', { min: 1 });
  const [[trx]] = await pool.query(
    'SELECT id_transaction, id_treatment, status, status_bayar FROM transactions WHERE id_transaction = ? AND id_pasien = ?',
    [id, req.auth.id],
  );
  if (!trx || trx.id_treatment) throw new HttpError(404, 'Pesanan skincare tidak ditemukan');
  if (trx.status !== 'Dikirim') throw new HttpError(400, 'Konfirmasi hanya untuk pesanan yang sedang dikirim.');
  if (trx.status_bayar !== 'Lunas') throw new HttpError(400, 'Pesanan belum berstatus Lunas.');
  await setTransactionStatus(trx.id_transaction, 'Selesai');
  res.json({ message: 'Terima kasih! Pesanan dikonfirmasi telah diterima.' });
});

// --- ubah jadwal ---
router.get('/bookings/:id/availability', async (req, res) => {
  const [[trx]] = await pool.query('SELECT id_transaction, id_treatment FROM transactions WHERE id_transaction = ? AND id_pasien = ?', [req.params.id, req.auth.id]);
  if (!trx || !trx.id_treatment) throw new HttpError(404, 'Booking tidak ditemukan');
  res.json(await buildAvailability({ treatmentId: trx.id_treatment, date: text(req.query.date), allowPast: false, patientId: req.auth.id, excludeId: trx.id_transaction }));
});
router.put('/bookings/:id/jadwal', async (req, res) => {
  await reschedulePatient(Number(req.params.id), req.auth.id, req.body);
  res.json({ message: 'Jadwal berhasil diubah.' });
});

// --- poin & voucher ---
router.get('/poin', async (req, res) => res.json({ poin: await saldoPoin(pool, req.auth.id), ...C.POIN }));
router.post('/cek-potongan', async (req, res) => {
  const subtotal = Number(req.body.subtotal) || 0;
  res.json(await hitungPotongan(pool, { idPasien: req.auth.id, subtotal, kode: req.body.kode_voucher, pakaiPoin: !!req.body.pakai_poin }));
});

// --- ulasan bintang (hanya treatment milik sendiri yang sudah Selesai, sekali saja) ---
router.post('/ulasan', async (req, res) => {
  const bintang = int(req.body.bintang, 'Bintang', { min: 1 });
  if (bintang > 5) throw new HttpError(400, 'Bintang maksimal 5');
  const [[trx]] = await pool.query('SELECT id_transaction, id_treatment, status FROM transactions WHERE id_transaction = ? AND id_pasien = ?', [req.body.id_transaction, req.auth.id]);
  if (!trx || !trx.id_treatment || trx.status !== 'Selesai') throw new HttpError(400, 'Ulasan hanya untuk treatment yang sudah selesai');
  await pool.query('INSERT INTO ulasan (id_transaction, id_treatment, id_pasien, bintang, komentar) VALUES (?, ?, ?, ?, ?)',
    [trx.id_transaction, trx.id_treatment, req.auth.id, bintang, text(req.body.komentar).slice(0, 300) || null]);
  res.status(201).json({ message: 'Terima kasih atas ulasan Anda!' });
});

// --- notifikasi ---
router.get('/notifikasi', async (req, res) => {
  const [items] = await pool.query('SELECT id_notif, judul, isi, tautan, dibaca, dibuat_pada FROM notifikasi WHERE id_user = ? ORDER BY id_notif DESC LIMIT 30', [req.auth.id]);
  const [[u]] = await pool.query('SELECT COUNT(*) AS n FROM notifikasi WHERE id_user = ? AND dibaca = 0', [req.auth.id]);
  res.json({ belum_dibaca: u.n, items });
});
router.put('/notifikasi/baca', async (req, res) => {
  await pool.query('UPDATE notifikasi SET dibaca = 1 WHERE id_user = ? AND dibaca = 0', [req.auth.id]);
  res.json({ message: 'ok' });
});

// --- wishlist skincare ---
router.get('/wishlist', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT sp.id_product, sp.nama_produk, sp.kategori, sp.stok, sp.harga, sp.deskripsi, sp.cara_pakai, sp.komposisi
     FROM wishlist w JOIN skincare_products sp ON sp.id_product = w.id_product WHERE w.id_pasien = ? ORDER BY w.dibuat_pada DESC`, [req.auth.id]);
  res.json(rows);
});
router.post('/wishlist/:id', async (req, res) => {
  const id = int(req.params.id, 'Produk', { min: 1 });
  const [[prod]] = await pool.query('SELECT id_product FROM skincare_products WHERE id_product = ?', [id]);
  if (!prod) throw new HttpError(404, 'Produk tidak ditemukan');
  const [del] = await pool.query('DELETE FROM wishlist WHERE id_pasien = ? AND id_product = ?', [req.auth.id, id]);
  if (del.affectedRows) return res.json({ aktif: false });
  await pool.query('INSERT INTO wishlist (id_pasien, id_product) VALUES (?, ?)', [req.auth.id, id]);
  res.json({ aktif: true });
});

router.get('/profile', async (req, res) => {
  const [[u]] = await pool.query('SELECT id_user, nama_lengkap, email, no_hp, alamat FROM users WHERE id_user = ?', [req.auth.id]);
  if (!u) throw new HttpError(404, 'Akun tidak ditemukan');
  res.json(u);
});

router.put('/profile', async (req, res) => {
  const sets = ['nama_lengkap = ?', 'no_hp = ?', 'alamat = ?'];
  const params = [need(req.body.nama_lengkap, 'Nama lengkap'), need(req.body.no_hp, 'No. HP'), text(req.body.alamat) || null];
  const pw = text(req.body.password);
  if (pw) {
    if (pw.length < 6) throw new HttpError(400, 'Password minimal 6 karakter');
    sets.push('password = ?');
    params.push(hashPassword(pw));
  }
  params.push(req.auth.id);
  await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id_user = ? AND role = 'pasien'`, params);
  res.json({ message: 'Profil berhasil diperbarui', nama_lengkap: params[0] });
});

module.exports = router;
