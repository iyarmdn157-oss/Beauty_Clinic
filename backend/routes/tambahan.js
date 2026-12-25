// Route tambahan (hanya MENAMBAH, tidak mengubah route lama):
// - Rekap Kas Harian (kasir, admin)
// - Jadwal Kontrol Pasien / Follow-Up (kasir, admin)
// - Profil Jenis Kulit & Alergi Pasien (dokter, admin)
// - Target Omzet Bulanan (admin)
// - Riwayat Stok Produk / Restock & Opname (admin)
// - FAQ Klinik (admin CRUD + publik baca)
const express = require('express');
const pool = require('../db');
const { catat } = require('../log');
const { kirim } = require('../notif');
const { HttpError, text, need, int, money, isDate, todayLocal, addDays } = require('../helpers');

async function namaUserDari(req) {
  try {
    if (!req?.auth?.id) return null;
    const [[u]] = await pool.query('SELECT nama_lengkap FROM users WHERE id_user = ? LIMIT 1', [req.auth.id]);
    return u?.nama_lengkap || null;
  } catch {
    return null;
  }
}

// ---------- 1. REKAP KAS HARIAN (kasir & admin) ----------
const kasirRekapRouter = express.Router();
kasirRekapRouter.get('/', async (req, res) => {
  const tanggal = text(req.query.date) || todayLocal();
  if (!isDate(tanggal)) throw new HttpError(400, 'Format tanggal tidak valid');

  const [perMetodeRows] = await pool.query(
    `SELECT metode_bayar AS metode, COUNT(*) AS jumlah, COALESCE(SUM(total_bayar), 0) AS total
     FROM transactions
     WHERE status_bayar = 'Lunas' AND status <> 'Batal' AND DATE(dibayar_pada) = ?
     GROUP BY metode_bayar ORDER BY total DESC`,
    [tanggal],
  );
  const perMetode = perMetodeRows.map((r) => ({
    metode: r.metode,
    jumlah: Number(r.jumlah),
    total: Number(r.total),
  }));

  const [transaksi] = await pool.query(
    `SELECT t.id_transaction, t.kode_invoice, t.dibayar_pada, t.metode_bayar, t.total_bayar,
            t.uang_diterima, t.status,
            COALESCE(t.nama_kontak, p.nama_lengkap) AS nama_pasien,
            tr.nama_treatment, sp.nama_produk, t.qty_product
     FROM transactions t
     LEFT JOIN users p ON p.id_user = t.id_pasien
     LEFT JOIN treatments tr ON tr.id_treatment = t.id_treatment
     LEFT JOIN skincare_products sp ON sp.id_product = t.id_product
     WHERE t.status_bayar = 'Lunas' AND t.status <> 'Batal' AND DATE(t.dibayar_pada) = ?
     ORDER BY t.dibayar_pada DESC, t.id_transaction DESC`,
    [tanggal],
  );

  res.json({
    tanggal,
    ringkasan: {
      jumlah: perMetode.reduce((s, r) => s + r.jumlah, 0),
      total: perMetode.reduce((s, r) => s + r.total, 0),
    },
    perMetode,
    transaksi,
  });
});

// ---------- 2. JADWAL KONTROL PASIEN / FOLLOW-UP (kasir & admin) ----------
const followUpRouter = express.Router();
followUpRouter.get('/', async (req, res) => {
  const rentang = text(req.query.rentang) || '7';
  const today = todayLocal();
  let where = 'r.kontrol_berikutnya IS NOT NULL';
  let params = [];

  if (rentang === 'terlewat') {
    where += ' AND r.kontrol_berikutnya < ?';
    params = [today];
  } else if (rentang === '30') {
    where += ' AND r.kontrol_berikutnya >= ? AND r.kontrol_berikutnya <= ?';
    params = [today, addDays(today, 30)];
  } else {
    where += ' AND r.kontrol_berikutnya >= ? AND r.kontrol_berikutnya <= ?';
    params = [today, addDays(today, 7)];
  }

  const [rows] = await pool.query(
    `SELECT r.id_transaction, r.kontrol_berikutnya, r.keluhan, r.tindakan, r.anjuran,
            t.kode_invoice, t.id_pasien, t.tanggal_transaksi,
            COALESCE(t.nama_kontak, p.nama_lengkap) AS nama_pasien,
            COALESCE(t.hp_kontak, p.no_hp) AS no_hp,
            d.nama_lengkap AS nama_dokter,
            tr.nama_treatment
     FROM rekam_perawatan r
     JOIN transactions t ON t.id_transaction = r.id_transaction
     JOIN users p ON p.id_user = t.id_pasien
     LEFT JOIN users d ON d.id_user = r.id_dokter
     LEFT JOIN treatments tr ON tr.id_treatment = t.id_treatment
     WHERE ${where}
     ORDER BY r.kontrol_berikutnya ASC`,
    params,
  );
  res.json(rows);
});

followUpRouter.post('/:idTransaction/ingatkan', async (req, res) => {
  const idTrx = int(req.params.idTransaction, 'ID transaksi', { min: 1 });
  const [[row]] = await pool.query(
    `SELECT r.kontrol_berikutnya, t.id_pasien, t.kode_invoice
     FROM rekam_perawatan r
     JOIN transactions t ON t.id_transaction = r.id_transaction
     WHERE r.id_transaction = ?`,
    [idTrx],
  );
  if (!row || !row.kontrol_berikutnya) throw new HttpError(404, 'Jadwal kontrol tidak ditemukan');
  const tgl = String(row.kontrol_berikutnya).slice(0, 10);
  await kirim(
    row.id_pasien,
    'Pengingat jadwal kontrol',
    `Jadwal kontrol Anda untuk ${row.kode_invoice} adalah tanggal ${tgl}. Silakan lakukan booking ulang bila diperlukan.`,
    '/booking',
  );
  res.json({ message: 'Notifikasi pengingat kontrol dikirim ke akun pasien.' });
});

// ---------- 3. PROFIL JENIS KULIT & ALERGI PASIEN (dokter & admin) ----------
const JENIS_KULIT_VALID = ['', 'Normal', 'Berminyak', 'Kering', 'Kombinasi', 'Sensitif'];
const profilKulitRouter = express.Router();

profilKulitRouter.get('/pasien', async (req, res) => {
  const q = text(req.query.q);
  const like = `%${q}%`;
  if (req.auth.role === 'dokter') {
    const [rows] = await pool.query(
      `SELECT u.id_user, u.nama_lengkap, u.no_hp, u.email,
              pk.jenis_kulit, pk.alergi, pk.catatan, pk.diperbarui_oleh, pk.diperbarui_pada
       FROM users u
       LEFT JOIN profil_kulit_pasien pk ON pk.id_pasien = u.id_user
       WHERE u.role = 'pasien'
         AND EXISTS (SELECT 1 FROM transactions t WHERE t.id_pasien = u.id_user AND t.id_dokter = ?)
         ${q ? 'AND (u.nama_lengkap LIKE ? OR u.no_hp LIKE ? OR pk.jenis_kulit LIKE ? OR pk.alergi LIKE ?)' : ''}
       ORDER BY u.nama_lengkap ASC`,
      q ? [req.auth.id, like, like, like, like] : [req.auth.id],
    );
    return res.json(rows);
  }
  const [rows] = await pool.query(
    `SELECT u.id_user, u.nama_lengkap, u.no_hp, u.email,
            pk.jenis_kulit, pk.alergi, pk.catatan, pk.diperbarui_oleh, pk.diperbarui_pada
     FROM users u
     LEFT JOIN profil_kulit_pasien pk ON pk.id_pasien = u.id_user
     WHERE u.role = 'pasien'
       ${q ? 'AND (u.nama_lengkap LIKE ? OR u.no_hp LIKE ? OR pk.jenis_kulit LIKE ? OR pk.alergi LIKE ?)' : ''}
     ORDER BY u.nama_lengkap ASC`,
    q ? [like, like, like, like] : [],
  );
  res.json(rows);
});

profilKulitRouter.put('/:idPasien', async (req, res) => {
  const idPasien = int(req.params.idPasien, 'ID pasien', { min: 1 });
  const [[pasien]] = await pool.query("SELECT id_user, nama_lengkap FROM users WHERE id_user = ? AND role = 'pasien'", [idPasien]);
  if (!pasien) throw new HttpError(404, 'Pasien tidak ditemukan');

  const jenisKulit = text(req.body.jenis_kulit);
  if (!JENIS_KULIT_VALID.includes(jenisKulit)) {
    throw new HttpError(400, 'Jenis kulit tidak valid');
  }
  const alergi = text(req.body.alergi).slice(0, 1000) || null;
  const catatan = text(req.body.catatan).slice(0, 1000) || null;
  const oleh = await namaUserDari(req);

  await pool.query(
    `INSERT INTO profil_kulit_pasien (id_pasien, jenis_kulit, alergi, catatan, diperbarui_oleh)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       jenis_kulit = VALUES(jenis_kulit),
       alergi = VALUES(alergi),
       catatan = VALUES(catatan),
       diperbarui_oleh = VALUES(diperbarui_oleh)`,
    [idPasien, jenisKulit || null, alergi, catatan, oleh],
  );
  if (req.auth.role === 'admin') {
    await catat(req, 'Ubah Profil Kulit', `${pasien.nama_lengkap}: jenis kulit ${jenisKulit || '-'}`);
  }
  res.json({ message: 'Profil kulit pasien disimpan.' });
});

// ---------- 4. TARGET OMZET BULANAN (admin) ----------
const targetRouter = express.Router();
targetRouter.get('/', async (req, res) => {
  const now = new Date();
  const bulanList = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    bulanList.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const [targets] = await pool.query('SELECT bulan, target_omzet FROM target_bulanan WHERE bulan IN (?)', [bulanList]);
  const [omzetRows] = await pool.query(
    `SELECT DATE_FORMAT(tanggal_transaksi, '%Y-%m') AS bulan, COALESCE(SUM(total_bayar), 0) AS omzet, COUNT(*) AS jumlah
     FROM transactions
     WHERE status = 'Selesai' AND tanggal_transaksi >= ?
     GROUP BY bulan`,
    [`${bulanList[0]}-01`],
  );
  const items = bulanList.map((b) => {
    const t = targets.find((x) => x.bulan === b);
    const o = omzetRows.find((x) => x.bulan === b);
    const target = Number(t?.target_omzet || 0);
    const realisasi = Number(o?.omzet || 0);
    const persen = target > 0 ? Math.min(999, Math.round((realisasi / target) * 100)) : 0;
    return { bulan: b, target_omzet: target, realisasi, jumlah_transaksi: Number(o?.jumlah || 0), persen };
  });
  res.json({ bulanIni: bulanList[bulanList.length - 1], items });
});

targetRouter.put('/', async (req, res) => {
  const bulan = text(req.body.bulan);
  if (!/^\d{4}-\d{2}$/.test(bulan)) throw new HttpError(400, 'Format bulan tidak valid (YYYY-MM)');
  const targetOmzet = money(req.body.target_omzet, 'Target omzet');
  await pool.query(
    `INSERT INTO target_bulanan (bulan, target_omzet) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE target_omzet = VALUES(target_omzet)`,
    [bulan, targetOmzet],
  );
  await catat(req, 'Ubah Target Omzet', `Bulan ${bulan}: Rp ${targetOmzet.toLocaleString('id-ID')}`);
  res.json({ message: 'Target omzet berhasil disimpan.' });
});

// ---------- 5. RIWAYAT STOK PRODUK / RESTOCK & OPNAME (admin) ----------
const stokRouter = express.Router();
stokRouter.get('/', async (req, res) => {
  const idProduct = req.query.id_product ? int(req.query.id_product, 'Produk', { min: 1 }) : null;
  const [rows] = idProduct
    ? await pool.query('SELECT * FROM riwayat_stok WHERE id_product = ? ORDER BY waktu DESC, id_riwayat DESC LIMIT 100', [idProduct])
    : await pool.query('SELECT * FROM riwayat_stok ORDER BY waktu DESC, id_riwayat DESC LIMIT 100');
  res.json(rows);
});

stokRouter.post('/', async (req, res) => {
  const idProduct = int(req.body.id_product, 'Produk', { min: 1 });
  const tipe = text(req.body.tipe);
  if (!['Masuk', 'Keluar', 'Opname'].includes(tipe)) {
    throw new HttpError(400, 'Tipe harus Masuk, Keluar, atau Opname');
  }
  const jumlah = int(req.body.jumlah, 'Jumlah', { min: tipe === 'Opname' ? 0 : 1 });
  const keterangan = text(req.body.keterangan).slice(0, 255) || null;
  const namaUser = await namaUserDari(req);

  const conn = await pool.getConnection();
  let prod;
  let sebelum;
  let sesudah;
  try {
    await conn.beginTransaction();
    [[prod]] = await conn.query('SELECT id_product, nama_produk, stok FROM skincare_products WHERE id_product = ? FOR UPDATE', [idProduct]);
    if (!prod) throw new HttpError(404, 'Produk tidak ditemukan');
    sebelum = Number(prod.stok);
    if (tipe === 'Masuk') sesudah = sebelum + jumlah;
    else if (tipe === 'Keluar') {
      if (jumlah > sebelum) throw new HttpError(400, `Stok tidak mencukupi (tersisa ${sebelum}).`);
      sesudah = sebelum - jumlah;
    } else {
      sesudah = jumlah;
    }
    await conn.query('UPDATE skincare_products SET stok = ? WHERE id_product = ?', [sesudah, idProduct]);
    await conn.query(
      'INSERT INTO riwayat_stok (id_product, nama_produk, tipe, jumlah, stok_sebelum, stok_sesudah, keterangan, nama_user) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [idProduct, prod.nama_produk, tipe, jumlah, sebelum, sesudah, keterangan, namaUser],
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  await catat(req, 'Mutasi Stok', `${prod.nama_produk} (${tipe} ${jumlah}): ${sebelum} → ${sesudah}${keterangan ? ` — ${keterangan}` : ''}`);
  res.status(201).json({ message: 'Mutasi stok berhasil dicatat.', stok_sebelum: sebelum, stok_sesudah: sesudah });
});

// ---------- 6. FAQ KLINIK (admin CRUD + publik) ----------
function readFaq(b) {
  const pertanyaan = need(b.pertanyaan, 'Pertanyaan').slice(0, 255);
  const jawaban = need(b.jawaban, 'Jawaban').slice(0, 2000);
  const urutan = Math.max(0, Math.floor(Number(b.urutan) || 0));
  const aktif = b.aktif === false || b.aktif === 0 ? 0 : 1;
  return [pertanyaan, jawaban, urutan, aktif];
}

const faqAdminRouter = express.Router();
faqAdminRouter.get('/', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM faq ORDER BY urutan ASC, id_faq ASC');
  res.json(rows);
});
faqAdminRouter.post('/', async (req, res) => {
  const data = readFaq(req.body);
  const [r] = await pool.query('INSERT INTO faq (pertanyaan, jawaban, urutan, aktif) VALUES (?, ?, ?, ?)', data);
  await catat(req, 'Tambah FAQ', data[0]);
  res.status(201).json({ message: 'FAQ berhasil ditambahkan', id: r.insertId });
});
faqAdminRouter.put('/:id', async (req, res) => {
  const data = readFaq(req.body);
  const [r] = await pool.query('UPDATE faq SET pertanyaan=?, jawaban=?, urutan=?, aktif=? WHERE id_faq=?', [...data, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'FAQ tidak ditemukan');
  await catat(req, 'Ubah FAQ', data[0]);
  res.json({ message: 'FAQ berhasil diperbarui' });
});
faqAdminRouter.delete('/:id', async (req, res) => {
  const [[lama]] = await pool.query('SELECT pertanyaan FROM faq WHERE id_faq = ?', [req.params.id]);
  const [r] = await pool.query('DELETE FROM faq WHERE id_faq = ?', [req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'FAQ tidak ditemukan');
  await catat(req, 'Hapus FAQ', lama?.pertanyaan || `ID #${req.params.id}`);
  res.json({ message: 'FAQ berhasil dihapus' });
});

const faqPublicRouter = express.Router();
faqPublicRouter.get('/', async (req, res) => {
  const [rows] = await pool.query('SELECT id_faq, pertanyaan, jawaban FROM faq WHERE aktif = 1 ORDER BY urutan ASC, id_faq ASC');
  res.json(rows);
});

module.exports = {
  kasirRekapRouter,
  followUpRouter,
  profilKulitRouter,
  targetRouter,
  stokRouter,
  faqAdminRouter,
  faqPublicRouter,
};
