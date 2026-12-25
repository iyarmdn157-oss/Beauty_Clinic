// Endpoint PUBLIK untuk website pasien (tanpa login): katalog treatment, skincare, dokter, ketersediaan jam
const router = require('express').Router();
const pool = require('../db');
const C = require('../config');
const { TX_SELECT } = require('../queries');
const mt = require('../midtrans');
const chat = require('../chat');
const { promoAktif } = require('../promo');
const { buildAvailability, createBooking, setTransactionStatus, DAY_NAMES } = require('../scheduling');
const { readContact, assertActiveLimit, rateLimit } = require('../guest');
const { HttpError, int, optionalAuth, requireRole, text, isDate, normPhone, todayLocal } = require('../helpers');

/** Metode bayar pilihan pengunjung (default Tunai = bayar di klinik) */
function readPaymentMethod(v, allowed = C.PAYMENT_LIST, fallback = 'Tunai') {
  const m = text(v) || fallback;
  if (!C.PAYMENT_LIST.includes(m)) throw new HttpError(400, 'Metode pembayaran tidak valid');
  if (!allowed.includes(m)) throw new HttpError(400, `Metode pembayaran ${m} tidak tersedia untuk pilihan ini. Pilih: ${allowed.join(', ')}.`);
  return m;
}

const writeLimit = rateLimit(C.publicWritesPerHour, 60 * 60 * 1000);
const chatLimit = rateLimit(C.chat.perWindow, 10 * 60 * 1000);
const trackLimit = rateLimit(40, 10 * 60 * 1000);

router.get('/treatments', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT t.id_treatment, t.nama_treatment, t.kategori, t.durasi_menit, t.harga, t.deskripsi, t.manfaat,
            (SELECT COUNT(*) FROM transactions x WHERE x.id_treatment = t.id_treatment AND x.status <> 'Batal') AS populer,
            (SELECT ROUND(AVG(bintang), 1) FROM ulasan u WHERE u.id_treatment = t.id_treatment) AS rating,
            (SELECT COUNT(*) FROM ulasan u WHERE u.id_treatment = t.id_treatment) AS jumlah_ulasan
     FROM treatments t ORDER BY populer DESC, t.id_treatment DESC`);
  res.json(rows);
});

router.get('/treatments/:id', async (req, res) => {
  const [[row]] = await pool.query(
    'SELECT id_treatment, nama_treatment, kategori, durasi_menit, harga, deskripsi, manfaat FROM treatments WHERE id_treatment = ?', [req.params.id]);
  if (!row) throw new HttpError(404, 'Treatment tidak ditemukan');
  res.json(row);
});

router.get('/treatments/:id/ulasan', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.bintang, u.komentar, u.dibuat_pada, p.nama_lengkap FROM ulasan u JOIN users p ON p.id_user = u.id_pasien
     WHERE u.id_treatment = ? ORDER BY u.id_ulasan DESC`, [req.params.id]);
  const rata = rows.length ? rows.reduce((s, r) => s + r.bintang, 0) / rows.length : 0;
  // hanya nama depan yang ditampilkan ke publik
  res.json({ rata: Math.round(rata * 10) / 10, jumlah: rows.length, ulasan: rows.slice(0, 20).map((r) => ({ bintang: r.bintang, komentar: r.komentar, tanggal: r.dibuat_pada, nama: String(r.nama_lengkap).split(' ')[0] })) });
});

router.get('/promo', async (req, res) => res.json(await promoAktif()));

router.get('/products', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id_product, nama_produk, kategori, stok, harga, deskripsi, cara_pakai, komposisi FROM skincare_products ORDER BY id_product DESC');
  res.json(rows);
});

router.get('/products/:id', async (req, res) => {
  const [[row]] = await pool.query(
    'SELECT id_product, nama_produk, kategori, stok, harga, deskripsi, cara_pakai, komposisi FROM skincare_products WHERE id_product = ?', [req.params.id]);
  if (!row) throw new HttpError(404, 'Produk tidak ditemukan');
  res.json(row);
});

// Daftar dokter + hari praktiknya (untuk halaman Beranda/Tentang Kami)
router.get('/doctors', async (req, res) => {
  const [docs] = await pool.query("SELECT id_user, nama_lengkap, spesialisasi FROM users WHERE role = 'dokter' ORDER BY nama_lengkap");
  const [jadwal] = await pool.query(
    "SELECT id_dokter, hari, TIME_FORMAT(jam_mulai, '%H:%i') AS mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS selesai FROM jadwal_dokter ORDER BY hari");
  res.json(docs.map((d) => ({
    ...d,
    jadwal: jadwal.filter((j) => j.id_dokter === d.id_user).map((j) => ({ hari: DAY_NAMES[j.hari], mulai: j.mulai, selesai: j.selesai })),
  })));
});

// Slot jam kosong per dokter. Jika pasien sedang login, slot yang bentrok dengan booking-nya ikut ditandai.
router.get('/availability', async (req, res) => {
  const auth = optionalAuth(req);
  const data = await buildAvailability({
    treatmentId: int(req.query.treatment_id, 'Treatment', { min: 1 }),
    date: text(req.query.date),
    dokterId: req.query.dokter_id ? int(req.query.dokter_id, 'Dokter', { min: 1 }) : null,
    allowPast: false,
    patientId: auth && auth.role === 'pasien' ? auth.id : null,
  });
  res.json(data);
});

// ============================================================
//  BOOKING & PESANAN — wajib login sebagai pasien (melihat website tetap bebas)
// ============================================================

// Booking treatment
router.post('/bookings', requireRole('pasien'), writeLimit, async (req, res) => {
  const b = req.body;
  const tanggal = text(b.tanggal);
  if (!isDate(tanggal)) throw new HttpError(400, 'Tanggal booking wajib dipilih');
  const contact = readContact(b);
  const idPasien = req.auth.id;
  await assertActiveLimit(idPasien);

  const trx = await createBooking({
    idPasien,
    idDokter: int(b.id_dokter, 'Dokter', { min: 1 }),
    idTreatment: int(b.id_treatment, 'Treatment', { min: 1 }),
    idProduct: b.id_product ? int(b.id_product, 'Produk', { min: 1 }) : null,
    qty: b.qty_product, tanggal, jamMulai: text(b.jam_mulai),
    status: 'Reservasi', metode: readPaymentMethod(b.metode_bayar, mt.allowedMethods().booking, 'Kasir'), statusBayar: 'Belum Bayar',
    catatan: b.catatan, sumber: 'online', kodeVoucher: b.kode_voucher, pakaiPoin: !!b.pakai_poin,
    kontak: { nama: contact.nama, hp: contact.hp, alamat: contact.alamat, ambil: null },
  }, { allowPast: false });
  res.status(201).json({ message: 'Booking berhasil! Silakan datang sesuai jadwal.', transaction: trx, tamu: false });
});

// Pesanan produk skincare (tanpa treatment): ambil di klinik atau kirim ke alamat
router.post('/orders', requireRole('pasien'), writeLimit, async (req, res) => {
  const b = req.body;
  const ambil = b.metode_ambil === 'Kirim' ? 'Kirim' : 'Ambil';
  const contact = readContact(b, { needAddress: ambil === 'Kirim' });
  const idPasien = req.auth.id;
  await assertActiveLimit(idPasien);

  const trx = await createBooking({
    idPasien, idTreatment: null, idDokter: null, wilayah: text(b.wilayah_kirim),
    idProduct: int(b.id_product, 'Produk', { min: 1 }), qty: b.qty_product,
    tanggal: todayLocal(), status: 'Diproses', statusBayar: 'Belum Bayar',
    // pesanan dikirim harus dibayar online (tanpa gateway: transfer manual); ambil di klinik boleh online atau di kasir
    metode: ambil === 'Kirim'
      ? readPaymentMethod(b.metode_bayar, mt.allowedMethods().shipping, mt.allowedMethods().shipping[0])
      : readPaymentMethod(b.metode_bayar, mt.allowedMethods().pickup, 'Kasir'),
    catatan: b.catatan, sumber: 'online', kodeVoucher: b.kode_voucher, pakaiPoin: !!b.pakai_poin,
    kontak: { nama: contact.nama, hp: contact.hp, alamat: contact.alamat, ambil: ambil === 'Kirim' ? 'Kirim ke alamat' : 'Ambil di klinik' },
  });
  res.status(201).json({ message: 'Pesanan berhasil dibuat!', transaction: trx, tamu: false });
});

router.get('/shipping-config', (req, res) => res.json(C.SHIPPING));

// Asisten virtual (chatbot konsultasi kulit)
router.get('/chat-config', (req, res) => res.json({ enabled: chat.enabled() }));
router.post('/chat', chatLimit, async (req, res) => res.json(await chat.ask(req.body && req.body.messages)));

// ============================================================
//  PEMBAYARAN ONLINE (Midtrans Snap)
// ============================================================
// Info untuk halaman booking/pesan: metode apa saja yang tersedia + kunci publik Snap
router.get('/payment-config', (req, res) => {
  const a = mt.allowedMethods();
  res.json({ ...a, clientKey: a.online ? C.payment.clientKey : null, snapUrl: a.online ? mt.snapBase() : null });
});

// Mulai pembayaran: kembalikan token Snap untuk transaksi yang belum lunas
router.post('/pay', trackLimit, async (req, res) => {
  const trx = await findByCodeAndPhone(req.body);
  if (trx.status === 'Batal') throw new HttpError(400, 'Booking/pesanan ini sudah dibatalkan.');
  if (trx.status_bayar === 'Lunas') throw new HttpError(400, 'Pembayaran sudah lunas.');
  const orderId = `${trx.kode_invoice}~${Date.now().toString(36)}`; // order id unik tiap percobaan
  const snap = await mt.createSnap(trx, orderId);
  await pool.query('UPDATE transactions SET midtrans_order_id = ? WHERE id_transaction = ?', [orderId, trx.id_transaction]); // metode menjadi Online saat pembayaran berhasil
  res.json({ token: snap.token, redirect_url: snap.redirect_url, clientKey: C.payment.clientKey, snapUrl: mt.snapBase() });
});

// Cek status ke Midtrans (dipakai setelah pembayaran selesai; juga berguna saat webhook tidak bisa menjangkau server, mis. localhost)
router.post('/pay/check', trackLimit, async (req, res) => {
  let trx = await findByCodeAndPhone(req.body);
  if (trx.status_bayar !== 'Lunas' && trx.midtrans_order_id && mt.enabled()) {
    const n = await mt.fetchStatus(trx.midtrans_order_id);
    if (n) await mt.applyNotification(trx, n);
    [[trx]] = await pool.query(`${TX_SELECT} WHERE t.id_transaction = ?`, [trx.id_transaction]);
  }
  res.json(trx);
});

// Webhook Midtrans (daftarkan di dashboard Midtrans: Settings > Configuration > Payment Notification URL)
router.post('/midtrans/notification', async (req, res) => {
  const n = req.body || {};
  if (!mt.enabled() || !mt.validSignature(n)) return res.status(403).json({ message: 'Signature tidak valid' });
  const kode = String(n.order_id || '').split('~')[0];
  const [[trx]] = await pool.query(`${TX_SELECT} WHERE t.kode_invoice = ?`, [kode]);
  if (trx) await mt.applyNotification(trx, n);
  res.json({ message: 'ok' });
});

// Lacak pesanan/booking: kode + no. HP yang dipakai saat memesan (tanpa login)
async function findByCodeAndPhone(body) {
  const kode = text(body.kode).toUpperCase();
  const hp = normPhone(body.hp);
  if (!kode || !hp) throw new HttpError(400, 'Kode dan No. HP wajib diisi');
  const [[trx]] = await (require('../db')).query(`${TX_SELECT} WHERE t.kode_invoice = ?`, [kode]);
  const same = trx && normPhone(trx.hp_pasien) === hp;
  if (!same) throw new HttpError(404, 'Pesanan tidak ditemukan. Periksa kembali kode dan No. HP Anda.');
  return trx;
}
router.post('/track', trackLimit, async (req, res) => res.json(await findByCodeAndPhone(req.body)));
router.post('/track/cancel', trackLimit, async (req, res) => {
  const trx = await findByCodeAndPhone(req.body);
  await setTransactionStatus(trx.id_transaction, 'Batal', { pasienId: trx.id_pasien, patientCancel: true });
  res.json({ message: 'Berhasil dibatalkan.' });
});
router.post('/track/diterima', trackLimit, async (req, res) => {
  const trx = await findByCodeAndPhone(req.body);
  if (trx.id_treatment) throw new HttpError(400, 'Konfirmasi diterima hanya untuk pesanan skincare.');
  if (trx.status !== 'Dikirim') throw new HttpError(400, 'Konfirmasi hanya untuk pesanan yang sedang dikirim.');
  if (trx.status_bayar !== 'Lunas') throw new HttpError(400, 'Pesanan belum berstatus Lunas.');
  await setTransactionStatus(trx.id_transaction, 'Selesai');
  res.json({ message: 'Terima kasih! Pesanan dikonfirmasi telah diterima.' });
});

module.exports = router;
