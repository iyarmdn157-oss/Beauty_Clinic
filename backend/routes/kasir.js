// Endpoint untuk KASIR / resepsionis (admin juga boleh). Alamat dasar: /api/kasir
const router = require('express').Router();
const pool = require('../db');
const C = require('../config');
const { TX_SELECT, TX_ORDER_ASC } = require('../queries');
const { setTransactionStatus } = require('../scheduling');
const { kirim } = require('../notif');
const { HttpError, text, int, money, isDate, todayLocal, nowStamp } = require('../helpers');

// Daftar kunjungan pasien: per tanggal (bawaan hari ini), atau cari invoice / nama / No. HP di semua tanggal
router.get('/kunjungan', async (req, res) => {
  const q = text(req.query.q);
  const tanggal = text(req.query.date) || todayLocal();
  if (!isDate(tanggal)) throw new HttpError(400, 'Format tanggal tidak valid');
  const where = ["t.status <> 'Batal'", 't.id_treatment IS NOT NULL'];
  const params = [];
  if (q) {
    where.push('(t.kode_invoice LIKE ? OR COALESCE(t.nama_kontak, p.nama_lengkap) LIKE ? OR COALESCE(t.hp_kontak, p.no_hp) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  } else {
    where.push('t.tanggal_transaksi = ?');
    params.push(tanggal);
  }
  const [rows] = await pool.query(`${TX_SELECT} WHERE ${where.join(' AND ')} ${TX_ORDER_ASC} LIMIT 100`, params);
  res.json(rows);
});

// Daftar tagihan yang belum dibayar (bisa dicari dengan nomor invoice / nama / No. HP) + ringkasan penerimaan hari ini
router.get('/', async (req, res) => {
  const q = text(req.query.q);
  const where = ["t.status <> 'Batal'", "t.status_bayar = 'Belum Bayar'"];
  const params = [];
  if (q) {
    where.push('(t.kode_invoice LIKE ? OR COALESCE(t.nama_kontak, p.nama_lengkap) LIKE ? OR COALESCE(t.hp_kontak, p.no_hp) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const [tagihan] = await pool.query(
    `${TX_SELECT} WHERE ${where.join(' AND ')} ORDER BY ABS(DATEDIFF(t.tanggal_transaksi, ?)) ASC, t.jam_mulai ASC, t.id_transaction ASC LIMIT 50`,
    [...params, todayLocal()]);
  const [rows] = await pool.query(
    `SELECT metode_bayar, COUNT(*) AS jumlah, COALESCE(SUM(total_bayar), 0) AS total FROM transactions
     WHERE status_bayar = 'Lunas' AND status <> 'Batal' AND DATE(dibayar_pada) = ? GROUP BY metode_bayar ORDER BY total DESC`, [todayLocal()]);
  const perMetode = rows.map((r) => ({ metode: r.metode_bayar, jumlah: Number(r.jumlah), total: Number(r.total) }));
  res.json({
    tagihan,
    hariIni: { jumlah: perMetode.reduce((s, r) => s + r.jumlah, 0), total: perMetode.reduce((s, r) => s + r.total, 0), perMetode },
  });
});

// Terima pembayaran di kasir. Tunai: wajib isi uang diterima (kembalian dihitung). tandai_selesai: sekalian selesaikan (mis. produk diambil)
router.post('/bayar/:id', async (req, res) => {
  const id = int(req.params.id, 'ID', { min: 1 });
  const metode = text(req.body.metode);
  if (!C.KASIR_METHODS.includes(metode)) throw new HttpError(400, `Metode kasir harus salah satu dari: ${C.KASIR_METHODS.join(', ')}`);
  const conn = await pool.getConnection();
  let trx;
  let kembalian = 0;
  try {
    await conn.beginTransaction();
    [[trx]] = await conn.query('SELECT * FROM transactions WHERE id_transaction = ? FOR UPDATE', [id]);
    if (!trx) throw new HttpError(404, 'Transaksi tidak ditemukan');
    if (trx.status === 'Batal') throw new HttpError(400, 'Transaksi ini sudah dibatalkan.');
    if (trx.status_bayar === 'Lunas') throw new HttpError(409, 'Transaksi ini sudah lunas.');
    const total = Number(trx.total_bayar);
    let diterima = null;
    if (metode === 'Tunai') {
      diterima = money(req.body.uang_diterima, 'Uang diterima');
      if (diterima < total) throw new HttpError(400, `Uang diterima kurang Rp ${(total - diterima).toLocaleString('id-ID')}`);
      kembalian = diterima - total;
    }
    await conn.query(
      "UPDATE transactions SET status_bayar = 'Lunas', metode_bayar = ?, dibayar_pada = ?, uang_diterima = ?, kanal_bayar = NULL WHERE id_transaction = ?",
      [metode, nowStamp(), diterima, id]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  await kirim(trx.id_pasien, 'Pembayaran diterima', `Pembayaran ${trx.kode_invoice} sudah lunas. Terima kasih!`);
  const sendiri = trx.id_treatment || trx.metode_ambil !== 'Kirim ke alamat'; // pesanan dikirim tidak otomatis selesai
  if (req.body.tandai_selesai && sendiri && trx.status !== 'Selesai' && !(trx.id_treatment && String(trx.tanggal_transaksi).slice(0, 10) > todayLocal())) await setTransactionStatus(id, 'Selesai');
  const [[row]] = await pool.query(`${TX_SELECT} WHERE t.id_transaction = ?`, [id]);
  res.json({ message: `Pembayaran ${row.kode_invoice} diterima (${metode}).`, transaction: row, kembalian });
});

// Tandai bahwa pasien sudah dikirimi pengingat
router.post('/ingatkan/:id', async (req, res) => {
  const idTrx = int(req.params.id, 'ID', { min: 1 });
  const [r] = await pool.query('UPDATE transactions SET diingatkan_pada = ? WHERE id_transaction = ?', [nowStamp(), idTrx]);
  if (!r.affectedRows) throw new HttpError(404, 'Transaksi tidak ditemukan');
  const [[x]] = await pool.query('SELECT id_pasien, kode_invoice, tanggal_transaksi, jam_mulai FROM transactions WHERE id_transaction = ?', [idTrx]);
  if (x && x.jam_mulai) await kirim(x.id_pasien, 'Pengingat jadwal', `Jadwal ${x.kode_invoice}: ${String(x.tanggal_transaksi).slice(0, 10)} pukul ${String(x.jam_mulai).slice(0, 5)}. Mohon datang 10 menit lebih awal.`);
  res.json({ message: 'Ditandai sudah diingatkan' });
});

module.exports = router;
