// Endpoint untuk ADMIN (role = admin): dashboard, master data, transaksi, laporan, jadwal dokter
const router = require('express').Router();
const pool = require('../db');
const C = require('../config');
const { TX_SELECT, TX_ORDER_ASC, TX_ORDER_DESC } = require('../queries');
const {
  createBooking, setTransactionStatus, updateTransaction, buildAvailability, buildAgenda,
  getSchedule, saveSchedule, addLibur, deleteLibur, seedDefaultSchedule,
} = require('../scheduling');
const {
  HttpError, hashPassword, text, need, int, money, isDate, isEmail, todayLocal, nowStamp,
} = require('../helpers');
const { catat } = require('../log');

const fmtRp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
async function findRow(sql, params) {
  try {
    const [[row]] = await pool.query(sql, params);
    return row || null;
  } catch {
    return null;
  }
}

// ---------- STOK MENIPIS (hanya admin lewat requireRole di server.js) ----------
router.get('/admin/stok-menipis', async (req, res) => {
  const [[c]] = await pool.query('SELECT COUNT(*) AS jumlah FROM skincare_products WHERE stok <= ?', [C.lowStock]);
  const [items] = await pool.query(
    'SELECT id_product, nama_produk, kategori, stok, harga FROM skincare_products WHERE stok <= ? ORDER BY stok ASC, nama_produk ASC LIMIT 5',
    [C.lowStock],
  );
  res.json({ jumlah: Number(c.jumlah || 0), batas: C.lowStock, items });
});

// ---------- LOG AKTIVITAS (hanya admin lewat requireRole di server.js) ----------
router.get('/admin/log', async (req, res) => {
  const q = text(req.query.q);
  if (q) {
    const like = `%${q}%`;
    const [rows] = await pool.query(
      'SELECT id_log, id_user, nama_user, aksi, keterangan, waktu FROM log_aktivitas WHERE nama_user LIKE ? OR aksi LIKE ? OR keterangan LIKE ? ORDER BY waktu DESC, id_log DESC LIMIT 50',
      [like, like, like],
    );
    return res.json(rows);
  }
  const [rows] = await pool.query(
    'SELECT id_log, id_user, nama_user, aksi, keterangan, waktu FROM log_aktivitas ORDER BY waktu DESC, id_log DESC LIMIT 50',
  );
  res.json(rows);
});

// ---------- DASHBOARD ----------
// --- promo / kode voucher ---
function bacaVoucher(b) {
  const kode = text(b.kode).toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9_-]{3,30}$/.test(kode)) throw new HttpError(400, 'Kode 3-30 karakter (huruf/angka tanpa spasi)');
  const judul = text(b.judul).slice(0, 100);
  if (!judul) throw new HttpError(400, 'Judul promo wajib diisi');
  const tipe = b.tipe === 'persen' ? 'persen' : 'nominal';
  const nilai = Number(b.nilai);
  if (!(nilai > 0) || (tipe === 'persen' && nilai > 100)) throw new HttpError(400, 'Nilai potongan tidak valid');
  const angka = (v) => Math.max(0, Math.floor(Number(v) || 0));
  return [kode, judul, tipe, nilai, angka(b.min_belanja), angka(b.maks_potongan), angka(b.kuota), text(b.berlaku_sampai) || null, b.aktif === false || b.aktif === 0 ? 0 : 1];
}
router.get('/admin/vouchers', async (req, res) => {
  const [rows] = await pool.query(
    "SELECT v.*, (SELECT COUNT(*) FROM transactions t WHERE t.kode_voucher = v.kode AND t.status <> 'Batal') AS terpakai FROM vouchers v ORDER BY v.id_voucher DESC");
  res.json(rows);
});
router.post('/admin/vouchers', async (req, res) => {
  const data = bacaVoucher(req.body);
  await pool.query('INSERT INTO vouchers (kode, judul, tipe, nilai, min_belanja, maks_potongan, kuota, berlaku_sampai, aktif) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', data);
  await catat(req, 'Tambah Voucher', `${data[0]} - ${data[1]}`);
  res.status(201).json({ message: 'Promo dibuat' });
});
router.put('/admin/vouchers/:id', async (req, res) => {
  const lama = await findRow('SELECT kode, judul, tipe, nilai FROM vouchers WHERE id_voucher = ?', [req.params.id]);
  const data = bacaVoucher(req.body);
  const [r] = await pool.query('UPDATE vouchers SET kode = ?, judul = ?, tipe = ?, nilai = ?, min_belanja = ?, maks_potongan = ?, kuota = ?, berlaku_sampai = ?, aktif = ? WHERE id_voucher = ?',
    [...data, req.params.id]);
  if (r.affectedRows) {
    const fmtVal = (t, n) => (t === 'persen' ? `${Number(n)}%` : fmtRp(n));
    const ket = lama && (lama.tipe !== data[2] || Number(lama.nilai) !== Number(data[3]))
      ? `${data[0]} (${data[1]}): potongan ${fmtVal(lama.tipe, lama.nilai)} → ${fmtVal(data[2], data[3])}`
      : `${data[0]} - ${data[1]}`;
    await catat(req, 'Ubah Voucher', ket);
  }
  res.json({ message: 'Promo diperbarui' });
});
router.delete('/admin/vouchers/:id', async (req, res) => {
  const lama = await findRow('SELECT kode, judul FROM vouchers WHERE id_voucher = ?', [req.params.id]);
  const [r] = await pool.query('DELETE FROM vouchers WHERE id_voucher = ?', [req.params.id]);
  if (r.affectedRows) {
    await catat(req, 'Hapus Voucher', lama ? `${lama.kode} - ${lama.judul}` : `ID #${req.params.id}`);
  }
  res.json({ message: 'Promo dihapus' });
});

// --- analitik (hanya membaca data, tidak mengubah apa pun) ---
router.get('/admin/analitik', async (req, res) => {
  const dari = `${todayLocal().slice(0, 7)}-01`;
  const enamBulan = `DATE_SUB('${dari}', INTERVAL 5 MONTH)`;
  const [terlaris] = await pool.query(
    `SELECT tr.nama_treatment AS nama, COUNT(*) AS jumlah, COALESCE(SUM(CASE WHEN t.status = 'Selesai' THEN t.total_bayar END), 0) AS pendapatan
     FROM transactions t JOIN treatments tr ON tr.id_treatment = t.id_treatment WHERE t.status <> 'Batal'
     GROUP BY tr.id_treatment, tr.nama_treatment ORDER BY jumlah DESC, pendapatan DESC LIMIT 5`);
  const [produk] = await pool.query(
    `SELECT sp.nama_produk AS nama, SUM(t.qty_product) AS jumlah FROM transactions t JOIN skincare_products sp ON sp.id_product = t.id_product
     WHERE t.status <> 'Batal' AND t.qty_product > 0 GROUP BY sp.id_product, sp.nama_produk ORDER BY jumlah DESC LIMIT 5`);
  const [dokter] = await pool.query(
    `SELECT d.nama_lengkap AS nama, COUNT(*) AS jumlah FROM transactions t JOIN users d ON d.id_user = t.id_dokter
     WHERE t.status <> 'Batal' GROUP BY d.id_user, d.nama_lengkap ORDER BY jumlah DESC`);
  const [jam] = await pool.query(
    `SELECT HOUR(jam_mulai) AS jam, COUNT(*) AS jumlah FROM transactions WHERE status <> 'Batal' AND jam_mulai IS NOT NULL GROUP BY HOUR(jam_mulai) ORDER BY jam`);
  const [pasien] = await pool.query(
    `SELECT DATE_FORMAT(tanggal_transaksi, '%Y-%m') AS bulan, COUNT(DISTINCT id_pasien) AS pasien, COUNT(*) AS transaksi
     FROM transactions WHERE status <> 'Batal' AND tanggal_transaksi >= ${enamBulan} GROUP BY bulan ORDER BY bulan`);
  const [[promo]] = await pool.query(
    "SELECT COALESCE(SUM(diskon), 0) AS total_diskon, COUNT(CASE WHEN kode_voucher IS NOT NULL THEN 1 END) AS pakai_voucher, COALESCE(SUM(poin_dipakai), 0) AS poin_dipakai FROM transactions WHERE status <> 'Batal'");
  const [[ulasan]] = await pool.query('SELECT COUNT(*) AS jumlah, ROUND(AVG(bintang), 1) AS rata FROM ulasan');
  res.json({ terlaris, produk, dokter, jam, pasien, promo, ulasan });
});

router.get('/dashboard', async (req, res) => {
  const [[c]] = await pool.query(`
    SELECT (SELECT COUNT(*) FROM treatments) AS total_treatments,
           (SELECT COUNT(*) FROM skincare_products) AS total_products,
           (SELECT COUNT(*) FROM skincare_products WHERE stok <= ?) AS low_stock_count,
           COUNT(*) AS total_transaksi,
           COALESCE(SUM(status = 'Selesai'), 0)   AS selesai,
           COALESCE(SUM(status = 'Reservasi'), 0) AS reservasi,
           COALESCE(SUM(status IN ('Diproses', 'Dikirim')), 0) AS pesanan_aktif,
           COALESCE(SUM(status <> 'Batal' AND status_bayar = 'Belum Bayar'), 0) AS belum_bayar,
           COALESCE(SUM(status = 'Batal'), 0)     AS batal,
           COALESCE(SUM(DATE(tanggal_transaksi) = ? AND status <> 'Batal' AND id_treatment IS NOT NULL), 0) AS janji_hari_ini,
           COALESCE(SUM(CASE WHEN status = 'Selesai' THEN total_bayar END), 0) AS omzet
    FROM transactions`, [C.lowStock, todayLocal()]);

  const [recent] = await pool.query(`${TX_SELECT} ORDER BY t.id_transaction DESC LIMIT 5`);
  const [lowStock] = await pool.query(
    'SELECT id_product, nama_produk, kategori, stok, harga FROM skincare_products WHERE stok <= ? ORDER BY stok ASC, nama_produk ASC LIMIT 8', [C.lowStock]);
  const [byCategory] = await pool.query(`
    SELECT tr.kategori, COUNT(*) AS jumlah, COALESCE(SUM(COALESCE(t.harga_treatment, tr.harga)), 0) AS pendapatan
    FROM transactions t JOIN treatments tr ON tr.id_treatment = t.id_treatment
    WHERE t.status = 'Selesai' GROUP BY tr.kategori ORDER BY pendapatan DESC`);
  const [[skin]] = await pool.query(`
    SELECT COALESCE(SUM(t.qty_product), 0) AS jumlah,
           COALESCE(SUM(COALESCE(t.harga_produk, sp.harga) * t.qty_product), 0) AS pendapatan
    FROM transactions t JOIN skincare_products sp ON sp.id_product = t.id_product WHERE t.status = 'Selesai'`);

  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const [monthRows] = await pool.query(
    `SELECT DATE_FORMAT(tanggal_transaksi, '%Y-%m') AS bulan, COALESCE(SUM(total_bayar), 0) AS pendapatan, COUNT(*) AS jumlah
     FROM transactions WHERE status = 'Selesai' AND tanggal_transaksi >= ? GROUP BY bulan`, [`${months[0]}-01`]);
  const monthly = months.map((m) => {
    const row = monthRows.find((r) => r.bulan === m);
    return { bulan: m, pendapatan: Number(row?.pendapatan || 0), jumlah: Number(row?.jumlah || 0) };
  });

  res.json({
    stats: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Number(v)])),
    recent, lowStock, lowStockLimit: C.lowStock,
    byCategory: byCategory.map((r) => ({ kategori: r.kategori, jumlah: Number(r.jumlah), pendapatan: Number(r.pendapatan) })),
    skincare: { jumlah: Number(skin.jumlah), pendapatan: Number(skin.pendapatan) },
    monthly,
  });
});

// ---------- USERS (Pasien, Dokter & Kasir) ----------
async function listUsers(roles) {
  const [rows] = await pool.query(
    `SELECT u.id_user, u.nama_lengkap, u.email, u.no_hp, u.alamat, u.spesialisasi, u.role, u.tamu,
       (SELECT COUNT(*) FROM transactions t
         WHERE (u.role = 'pasien' AND t.id_pasien = u.id_user) OR (u.role = 'dokter' AND t.id_dokter = u.id_user)) AS total_kunjungan
     FROM users u WHERE u.role IN (?) ORDER BY u.nama_lengkap ASC`, [roles]);
  return rows;
}
router.get('/users', async (req, res) => {
  const role = text(req.query.role);
  res.json(await listUsers(role && C.MANAGED_ROLES.includes(role) ? [role] : C.MANAGED_ROLES));
});
router.get('/users/:role', async (req, res) => {
  if (!C.MANAGED_ROLES.includes(req.params.role)) throw new HttpError(400, 'Role tidak valid');
  res.json(await listUsers([req.params.role]));
});

function readUserBody(body, { creating }) {
  const role = text(body.role) || 'pasien';
  if (!C.MANAGED_ROLES.includes(role)) throw new HttpError(400, 'Role harus pasien, dokter, atau kasir');
  const email = need(body.email, 'Email').toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Format email tidak valid');
  const password = text(body.password);
  if (password && password.length < 6) throw new HttpError(400, 'Password minimal 6 karakter');
  return {
    nama_lengkap: need(body.nama_lengkap, 'Nama lengkap'), email,
    no_hp: text(body.no_hp) || null,
    alamat: role === 'pasien' ? text(body.alamat) || null : null,
    spesialisasi: role === 'dokter' ? text(body.spesialisasi) || null : null,
    role, password: password || (creating ? '123456' : ''),
  };
}
router.post('/users', async (req, res) => {
  const u = readUserBody(req.body, { creating: true });
  const [r] = await pool.query(
    'INSERT INTO users (nama_lengkap, email, password, no_hp, alamat, spesialisasi, role) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [u.nama_lengkap, u.email, hashPassword(u.password), u.no_hp, u.alamat, u.spesialisasi, u.role]);
  if (u.role === 'dokter') await seedDefaultSchedule(r.insertId); // dokter baru langsung punya jadwal Senin–Sabtu
  await catat(req, 'Tambah Pengguna', `${u.role}: ${u.nama_lengkap} (${u.email})`);
  res.status(201).json({ message: `Data ${u.role} berhasil ditambahkan`, id: r.insertId });
});
router.put('/users/:id', async (req, res) => {
  const u = readUserBody(req.body, { creating: false });
  const sets = ['nama_lengkap=?', 'email=?', 'no_hp=?', 'alamat=?', 'spesialisasi=?', 'role=?'];
  const params = [u.nama_lengkap, u.email, u.no_hp, u.alamat, u.spesialisasi, u.role];
  if (u.password) { sets.push('password=?'); params.push(hashPassword(u.password)); }
  params.push(req.params.id);
  const [r] = await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id_user=? AND role IN (?)`, [...params, C.MANAGED_ROLES]);
  if (!r.affectedRows) throw new HttpError(404, 'Data tidak ditemukan');
  await catat(req, 'Ubah Pengguna', `${u.role} #${req.params.id}: ${u.nama_lengkap} (${u.email})${u.password ? ' [password diperbarui]' : ''}`);
  res.json({ message: 'Data berhasil diperbarui' });
});
router.delete('/users/:id', async (req, res) => {
  const [[u]] = await pool.query('SELECT role, nama_lengkap, email FROM users WHERE id_user = ? AND role IN (?)', [req.params.id, C.MANAGED_ROLES]);
  if (!u) throw new HttpError(404, 'Data tidak ditemukan');
  await pool.query('DELETE FROM users WHERE id_user = ?', [req.params.id]);
  if (u.role === 'dokter') {
    await pool.query('DELETE FROM jadwal_dokter WHERE id_dokter = ?', [req.params.id]);
    await pool.query('DELETE FROM libur_dokter WHERE id_dokter = ?', [req.params.id]);
  }
  await catat(req, 'Hapus Pengguna', `${u.role} #${req.params.id}: ${u.nama_lengkap} (${u.email})`);
  res.json({ message: 'Data berhasil dihapus' });
});

// ---------- TREATMENTS ----------
function readTreatment(b) {
  return [
    need(b.nama_treatment, 'Nama treatment'), need(b.kategori, 'Kategori'),
    int(b.durasi_menit, 'Durasi', { min: 1 }), money(b.harga, 'Harga'),
    text(b.deskripsi) || null, text(b.manfaat) || null,
  ];
}
router.get('/treatments', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM treatments ORDER BY id_treatment DESC');
  res.json(rows);
});
router.post('/treatments', async (req, res) => {
  const data = readTreatment(req.body);
  const [r] = await pool.query(
    'INSERT INTO treatments (nama_treatment, kategori, durasi_menit, harga, deskripsi, manfaat) VALUES (?, ?, ?, ?, ?, ?)', data);
  await catat(req, 'Tambah Treatment', `${data[0]} (${fmtRp(data[3])})`);
  res.status(201).json({ message: 'Treatment berhasil ditambahkan', id: r.insertId });
});
router.put('/treatments/:id', async (req, res) => {
  const lama = await findRow('SELECT nama_treatment, harga FROM treatments WHERE id_treatment = ?', [req.params.id]);
  const data = readTreatment(req.body);
  const [r] = await pool.query(
    'UPDATE treatments SET nama_treatment=?, kategori=?, durasi_menit=?, harga=?, deskripsi=?, manfaat=? WHERE id_treatment=?',
    [...data, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Treatment tidak ditemukan');
  const ket = lama && Number(lama.harga) !== Number(data[3])
    ? `${data[0]}: harga ${fmtRp(lama.harga)} → ${fmtRp(data[3])}`
    : `${data[0]} (${fmtRp(data[3])})`;
  await catat(req, 'Ubah Treatment', ket);
  res.json({ message: 'Treatment berhasil diperbarui' });
});
router.delete('/treatments/:id', async (req, res) => {
  const lama = await findRow('SELECT nama_treatment FROM treatments WHERE id_treatment = ?', [req.params.id]);
  const [r] = await pool.query('DELETE FROM treatments WHERE id_treatment = ?', [req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Treatment tidak ditemukan');
  await catat(req, 'Hapus Treatment', lama ? `${lama.nama_treatment} (#${req.params.id})` : `ID #${req.params.id}`);
  res.json({ message: 'Treatment berhasil dihapus' });
});

// ---------- SKINCARE PRODUCTS ----------
function readProduct(b) {
  return [
    need(b.nama_produk, 'Nama produk'), text(b.kategori) || 'Lainnya',
    int(b.stok, 'Stok', { min: 0 }), money(b.harga, 'Harga'),
    text(b.deskripsi) || null, text(b.cara_pakai) || null, text(b.komposisi) || null,
  ];
}
router.get('/products', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM skincare_products ORDER BY id_product DESC');
  res.json(rows);
});
router.post('/products', async (req, res) => {
  const data = readProduct(req.body);
  const [r] = await pool.query(
    'INSERT INTO skincare_products (nama_produk, kategori, stok, harga, deskripsi, cara_pakai, komposisi) VALUES (?, ?, ?, ?, ?, ?, ?)', data);
  await catat(req, 'Tambah Produk', `${data[0]} (stok ${data[2]}, ${fmtRp(data[3])})`);
  res.status(201).json({ message: 'Produk skincare berhasil ditambahkan', id: r.insertId });
});
router.put('/products/:id', async (req, res) => {
  const lama = await findRow('SELECT nama_produk, stok, harga FROM skincare_products WHERE id_product = ?', [req.params.id]);
  const data = readProduct(req.body);
  const [r] = await pool.query(
    'UPDATE skincare_products SET nama_produk=?, kategori=?, stok=?, harga=?, deskripsi=?, cara_pakai=?, komposisi=? WHERE id_product=?',
    [...data, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Produk tidak ditemukan');
  const ubah = [];
  if (lama && Number(lama.harga) !== Number(data[3])) ubah.push(`harga ${fmtRp(lama.harga)} → ${fmtRp(data[3])}`);
  if (lama && Number(lama.stok) !== Number(data[2])) ubah.push(`stok ${lama.stok} → ${data[2]}`);
  await catat(req, 'Ubah Produk', ubah.length ? `${data[0]}: ${ubah.join(', ')}` : `${data[0]} (stok ${data[2]}, ${fmtRp(data[3])})`);
  res.json({ message: 'Produk skincare berhasil diperbarui' });
});
router.delete('/products/:id', async (req, res) => {
  const lama = await findRow('SELECT nama_produk FROM skincare_products WHERE id_product = ?', [req.params.id]);
  const [r] = await pool.query('DELETE FROM skincare_products WHERE id_product = ?', [req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Produk tidak ditemukan');
  await catat(req, 'Hapus Produk', lama ? `${lama.nama_produk} (#${req.params.id})` : `ID #${req.params.id}`);
  res.json({ message: 'Produk skincare berhasil dihapus' });
});

// ---------- TRANSACTIONS ----------
router.get('/transactions', async (req, res) => {
  const [rows] = await pool.query(`${TX_SELECT} ${TX_ORDER_DESC}`);
  res.json(rows);
});

// Admin membuat transaksi. jenis = 'treatment' (booking + produk opsional) atau 'produk' (penjualan/pesanan skincare saja).
// Aturan anti-bentrok sama dengan booking online (lihat scheduling.js)
router.post('/transactions', async (req, res) => {
  const b = req.body;
  const tanggal = b.tanggal_transaksi ? text(b.tanggal_transaksi) : todayLocal();
  if (!isDate(tanggal)) throw new HttpError(400, 'Format tanggal tidak valid (YYYY-MM-DD)');
  const idPasien = int(b.id_pasien, 'Pasien', { min: 1 });
  const metode = C.PAYMENT_LIST.includes(b.metode_bayar) ? b.metode_bayar : 'Tunai';
  const statusBayar = C.PAYMENT_STATUS_LIST.includes(b.status_bayar) ? b.status_bayar : 'Belum Bayar';
  const common = {
    idPasien, idProduct: b.id_product ? int(b.id_product, 'Produk', { min: 1 }) : null, qty: b.qty_product,
    metode, statusBayar, catatan: b.catatan, sumber: 'admin',
  };

  let trx;
  if (b.jenis === 'produk') {
    // penjualan/pesanan produk saja: tanpa dokter & jam
    const [[pasien]] = await pool.query("SELECT nama_lengkap, no_hp, alamat FROM users WHERE id_user = ? AND role = 'pasien'", [idPasien]);
    if (!pasien) throw new HttpError(400, 'Pasien tidak ditemukan');
    const kirim = b.metode_ambil === 'Kirim ke alamat';
    const alamat = text(b.alamat_kirim) || pasien.alamat || '';
    if (kirim && alamat.length < 10) throw new HttpError(400, 'Alamat pengiriman wajib diisi lengkap');
    const status = b.status || 'Diproses';
    trx = await createBooking({
      ...common, idTreatment: null, idDokter: null, tanggal, status, wilayah: text(b.wilayah_kirim),
      kontak: { nama: pasien.nama_lengkap, hp: pasien.no_hp, alamat: kirim ? alamat : null, ambil: kirim ? 'Kirim ke alamat' : 'Ambil di klinik' },
    }, { allowPast: true });
  } else {
    trx = await createBooking({
      ...common,
      idDokter: int(b.id_dokter, 'Dokter', { min: 1 }),
      idTreatment: int(b.id_treatment, 'Treatment', { min: 1 }),
      tanggal, jamMulai: text(b.jam_mulai),
      status: C.STATUS_TREATMENT.includes(b.status) ? b.status : 'Reservasi',
    }, { allowPast: true });
  }
  res.status(201).json({ message: 'Transaksi berhasil disimpan', id: trx.id_transaction, transaction: trx });
});

// Update pesanan: data pemesan, alamat/pengambilan, metode & status bayar, status, dan jadwal (booking)
router.put('/transactions/:id', async (req, res) => {
  const trx = await updateTransaction(int(req.params.id, 'ID', { min: 1 }), req.body || {});
  res.json({ message: 'Pesanan berhasil diperbarui', transaction: trx });
});

router.put('/transactions/:id/status', async (req, res) => {
  const lama = await findRow('SELECT kode_invoice, status FROM transactions WHERE id_transaction = ?', [req.params.id]);
  await setTransactionStatus(req.params.id, req.body.status);
  await catat(req, 'Ubah Status Transaksi', `${lama?.kode_invoice || '#' + req.params.id}: ${lama?.status || '?'} → ${req.body.status}`);
  res.json({ message: `Status transaksi diubah menjadi ${req.body.status}` });
});

// ---------- REPORT ----------
router.get('/reports', async (req, res) => {
  const start = text(req.query.start);
  const end = text(req.query.end);
  const status = text(req.query.status);
  if (start && !isDate(start)) throw new HttpError(400, 'Tanggal awal tidak valid');
  if (end && !isDate(end)) throw new HttpError(400, 'Tanggal akhir tidak valid');
  if (start && end && start > end) throw new HttpError(400, 'Tanggal awal tidak boleh melebihi tanggal akhir');

  const where = [];
  const params = [];
  if (start) { where.push('DATE(t.tanggal_transaksi) >= ?'); params.push(start); }
  if (end) { where.push('DATE(t.tanggal_transaksi) <= ?'); params.push(end); }
  if (status && status !== 'Semua') {
    if (!C.STATUS_LIST.includes(status)) throw new HttpError(400, 'Status tidak valid');
    where.push('t.status = ?'); params.push(status);
  }
  const [rows] = await pool.query(`${TX_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ${TX_ORDER_ASC}`, params);
  const selesai = rows.filter((r) => r.status === 'Selesai');
  res.json({
    data: rows,
    summary: {
      jumlah_data: rows.length,
      transaksi_selesai: selesai.length,
      transaksi_reservasi: rows.filter((r) => C.STATUS_ACTIVE.includes(r.status)).length,
      transaksi_batal: rows.filter((r) => r.status === 'Batal').length,
      produk_terjual: selesai.reduce((s, r) => s + Number(r.qty_product || 0), 0),
      omzet_bersih: selesai.reduce((s, r) => s + Number(r.total_bayar || 0), 0),
    },
  });
});

// ---------- JADWAL & AGENDA ----------
router.get('/admin/availability', async (req, res) => {
  res.json(await buildAvailability({
    treatmentId: int(req.query.treatment_id, 'Treatment', { min: 1 }),
    date: text(req.query.date),
    dokterId: req.query.dokter_id ? int(req.query.dokter_id, 'Dokter', { min: 1 }) : null,
    allowPast: true, // admin boleh mencatat kunjungan yang sudah lewat
    excludeId: req.query.exclude_id ? int(req.query.exclude_id, 'ID', { min: 1 }) : 0, // saat mengubah jadwal booking itu sendiri
  }));
});
router.get('/admin/agenda', async (req, res) => res.json(await buildAgenda(text(req.query.date) || todayLocal())));

const dokterId = (req) => int(req.params.dokterId, 'Dokter', { min: 1 });
router.get('/admin/schedule/:dokterId', async (req, res) => res.json(await getSchedule(dokterId(req))));
router.put('/admin/schedule/:dokterId', async (req, res) => {
  const { conflicts } = await saveSchedule(dokterId(req), req.body.jadwal);
  res.json({ message: 'Jadwal praktik berhasil disimpan', conflicts });
});
router.post('/admin/schedule/:dokterId/libur', async (req, res) => {
  await addLibur(dokterId(req), text(req.body.tanggal), req.body.keterangan);
  res.status(201).json({ message: 'Hari libur ditambahkan' });
});
router.delete('/admin/schedule/:dokterId/libur/:id', async (req, res) => {
  await deleteLibur(dokterId(req), int(req.params.id, 'ID', { min: 1 }));
  res.json({ message: 'Hari libur dihapus' });
});

module.exports = router;
