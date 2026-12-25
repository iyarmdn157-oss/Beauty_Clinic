/** Voucher & poin member. Semua potongan SELALU dihitung di server. */
const pool = require('./db');
const C = require('./config');
const { HttpError, text, todayLocal } = require('./helpers');

const MIN_BAYAR = 1000; // total tidak boleh Rp0 (gateway pembayaran menolak)

/** Saldo poin dihitung dari transaksi: didapat dari yang Lunas, berkurang oleh yang dipakai. Batal otomatis tidak dihitung. */
async function saldoPoin(db, idPasien, lock = '') {
  const [rows] = await db.query(
    `SELECT total_bayar, ongkir, status_bayar, poin_dipakai FROM transactions WHERE id_pasien = ? AND status <> 'Batal' ${lock}`, [idPasien]);
  let poin = 0;
  for (const r of rows) {
    if (r.status_bayar === 'Lunas') poin += Math.floor((Number(r.total_bayar) - Number(r.ongkir || 0)) / C.POIN.belanjaPerPoin);
    poin -= Number(r.poin_dipakai || 0);
  }
  return Math.max(0, poin);
}

/** Hitung potongan. subtotal = harga barang/treatment (tanpa ongkir). Dipakai untuk pratinjau dan saat menyimpan (lock = 'FOR UPDATE'). */
async function hitungPotongan(db, { idPasien, subtotal, kode, pakaiPoin }, lock = '') {
  const maks = Math.max(0, subtotal - MIN_BAYAR);
  let voucher = null;
  let diskonVoucher = 0;
  const k = text(kode).toUpperCase();
  if (k) {
    const [[v]] = await db.query(`SELECT * FROM vouchers WHERE kode = ? ${lock}`, [k]);
    if (!v || !v.aktif) throw new HttpError(400, 'Kode voucher tidak ditemukan atau sudah tidak aktif');
    if (v.berlaku_sampai && String(v.berlaku_sampai).slice(0, 10) < todayLocal()) throw new HttpError(400, 'Voucher sudah kedaluwarsa');
    if (subtotal < Number(v.min_belanja)) throw new HttpError(400, `Voucher berlaku untuk belanja minimal Rp${Number(v.min_belanja).toLocaleString('id-ID')}`);
    const [pakai] = await db.query(`SELECT id_pasien FROM transactions WHERE kode_voucher = ? AND status <> 'Batal' ${lock}`, [k]);
    if (pakai.some((x) => x.id_pasien === idPasien)) throw new HttpError(400, 'Anda sudah pernah memakai voucher ini');
    if (v.kuota > 0 && pakai.length >= v.kuota) throw new HttpError(400, 'Kuota voucher sudah habis');
    diskonVoucher = v.tipe === 'persen' ? Math.floor(subtotal * Number(v.nilai) / 100) : Number(v.nilai);
    if (v.tipe === 'persen' && Number(v.maks_potongan) > 0) diskonVoucher = Math.min(diskonVoucher, Number(v.maks_potongan));
    diskonVoucher = Math.min(diskonVoucher, maks);
    voucher = k;
  }
  let poinDipakai = 0;
  if (pakaiPoin) {
    const saldo = await saldoPoin(db, idPasien, lock);
    poinDipakai = Math.min(saldo, Math.floor((maks - diskonVoucher) / C.POIN.nilai));
  }
  const diskonPoin = poinDipakai * C.POIN.nilai;
  return { voucher, diskonVoucher, poinDipakai, diskonPoin, diskon: diskonVoucher + diskonPoin };
}

/** Voucher yang masih bisa dipakai — ditampilkan di Beranda */
async function promoAktif() {
  const [rows] = await pool.query(
    `SELECT v.kode, v.judul, v.tipe, v.nilai, v.min_belanja, v.maks_potongan, v.berlaku_sampai FROM vouchers v
     WHERE v.aktif = 1 AND (v.berlaku_sampai IS NULL OR v.berlaku_sampai >= ?)
       AND (v.kuota = 0 OR v.kuota > (SELECT COUNT(*) FROM transactions t WHERE t.kode_voucher = v.kode AND t.status <> 'Batal'))
     ORDER BY v.id_voucher DESC`, [todayLocal()]);
  return rows;
}

module.exports = { saldoPoin, hitungPotongan, promoAktif };
