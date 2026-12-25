/**
 * CHECKOUT TANPA AKUN (tamu) — seperti toko online.
 * Pengunjung cukup mengisi data diri. Di balik layar sistem membuat/memakai "akun tamu"
 * (users.tamu = 1, tidak bisa login) agar relasi tabel transactions tetap utuh.
 */
const crypto = require('crypto');
const pool = require('./db');
const C = require('./config');
const { HttpError, text, need, isEmail, normPhone, isPhone, hashPassword, todayLocal } = require('./helpers');

/** Baca & validasi data diri dari form */
function readContact(b, { needAddress = false } = {}) {
  const nama = need(b.nama_kontak, 'Nama lengkap');
  const hpRaw = need(b.hp_kontak, 'No. HP / WhatsApp');
  if (!isPhone(hpRaw)) throw new HttpError(400, 'No. HP tidak valid (contoh: 081234567890)');
  const email = text(b.email_kontak).toLowerCase();
  if (email && !isEmail(email)) throw new HttpError(400, 'Format email tidak valid');
  const alamat = text(b.alamat_kontak);
  if (needAddress && alamat.length < 10) throw new HttpError(400, 'Alamat lengkap wajib diisi (jalan, kecamatan, kota, kode pos)');
  return { nama: nama.slice(0, 100), hp: normPhone(hpRaw), email: email || null, alamat: alamat.slice(0, 255) || null };
}

/** Tentukan id pasien: akun yang sedang login, atau akun tamu (dibuat/dipakai ulang berdasarkan email/no. HP) */
async function resolvePatient(auth, c) {
  if (auth && auth.role === 'pasien') return { idPasien: auth.id, isGuest: false };

  let user = null;
  if (c.email) {
    const [r] = await pool.query('SELECT id_user, role, tamu FROM users WHERE LOWER(email) = ?', [c.email]);
    user = r[0] || null;
    if (user && !(user.role === 'pasien' && user.tamu)) {
      throw new HttpError(409, 'Email ini sudah terdaftar. Silakan masuk ke akun Anda untuk melanjutkan.');
    }
  }
  if (!user) {
    const alt = `62${c.hp.slice(1)}`;
    const [r] = await pool.query(
      `SELECT id_user, role, tamu FROM users
       WHERE REPLACE(REPLACE(REPLACE(REPLACE(no_hp, ' ', ''), '-', ''), '+', ''), '.', '') IN (?, ?) LIMIT 1`, [c.hp, alt]);
    user = r[0] || null;
    if (user && !(user.role === 'pasien' && user.tamu)) {
      throw new HttpError(409, 'No. HP ini sudah terdaftar pada sebuah akun. Silakan masuk untuk melanjutkan.');
    }
  }

  if (user) { // tamu yang pernah memesan: perbarui datanya
    const sets = ['nama_lengkap = ?', 'alamat = COALESCE(?, alamat)'];
    const params = [c.nama, c.alamat];
    if (c.email) { sets.push('email = ?'); params.push(c.email); }
    params.push(user.id_user);
    await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id_user = ?`, params);
    return { idPasien: user.id_user, isGuest: true };
  }
  const email = c.email || `tamu.${c.hp}@tamu.clinic.local`;
  const [ins] = await pool.query(
    "INSERT INTO users (nama_lengkap, email, password, no_hp, alamat, role, tamu) VALUES (?, ?, ?, ?, ?, 'pasien', 1)",
    [c.nama, email, hashPassword(crypto.randomBytes(24).toString('hex')), c.hp, c.alamat]);
  return { idPasien: ins.insertId, isGuest: true };
}

/** Cegah satu orang menguasai banyak jadwal/stok */
async function assertActiveLimit(idPasien) {
  const [[r]] = await pool.query(
    `SELECT COUNT(*) AS n FROM transactions
     WHERE id_pasien = ? AND status IN (?) AND (DATE(tanggal_transaksi) >= ? OR id_treatment IS NULL)`,
    [idPasien, C.STATUS_ACTIVE, todayLocal()]);
  if (r.n >= C.maxActivePerPatient) {
    throw new HttpError(409, `Anda sudah memiliki ${r.n} booking/pesanan aktif (maksimal ${C.maxActivePerPatient}). Selesaikan atau batalkan salah satunya terlebih dahulu.`);
  }
}

/** Pembatas sederhana per alamat IP (in-memory) untuk endpoint publik yang menulis data */
const rateLimit = (max, windowMs) => {
  const hits = new Map(); // penampung TERPISAH per pembatas, agar chat tidak menghabiskan jatah booking
  return (req, res, next) => {
  const now = Date.now();
  const arr = (hits.get(req.ip) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) return res.status(429).json({ message: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi.' });
  arr.push(now);
  hits.set(req.ip, arr);
  next();
  };
};

module.exports = { readContact, resolvePatient, assertActiveLimit, rateLimit };
