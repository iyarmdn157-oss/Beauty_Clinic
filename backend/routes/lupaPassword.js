/**
 * Lupa password lewat email.
 *   POST /api/pemulihan/lupa-password   { email }              kirim tautan reset (selalu dijawab sama)
 *   GET  /api/pemulihan/cek-token?token=                        cek apakah tautan masih berlaku
 *   POST /api/pemulihan/reset-password  { token, password }     buat password baru
 *
 * Keamanan: token acak 256-bit, yang disimpan di database hanya hash-nya; berlaku 30 menit dan sekali pakai;
 * jawaban "lupa password" tidak membocorkan apakah email terdaftar; ada pembatasan jumlah permintaan.
 */
const express = require('express');
const crypto = require('crypto');
const pool = require('../db');
const { HttpError, hashPassword, isEmail, text } = require('../helpers');
const { kirimEmail } = require('../mailer');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const MASA_BERLAKU_MENIT = 30;
const NAMA_KLINIK = process.env.CLINIC_NAME || 'Aesthetic Beauty Clinic';
const frontendUrl = () => String(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
// catatan di terminal backend untuk membantu pengecekan (tidak ditampilkan ke pengunjung, dimatikan saat production)
const catat = (...a) => { if (process.env.NODE_ENV !== 'production') console.log('[LUPA PASSWORD]', ...a); };
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// pembatas sederhana di memori: maksimal `maks` kejadian per `jendelaMs` untuk satu kunci
const catatan = new Map();
function dalamBatas(kunci, maks, jendelaMs) {
  const now = Date.now();
  const arr = (catatan.get(kunci) || []).filter((t) => now - t < jendelaMs);
  if (arr.length >= maks) { catatan.set(kunci, arr); return false; }
  arr.push(now);
  catatan.set(kunci, arr);
  return true;
}
setInterval(() => { // bersihkan catatan lama
  const now = Date.now();
  for (const [k, arr] of catatan) if (!arr.some((t) => now - t < 15 * 60 * 1000)) catatan.delete(k);
}, 10 * 60 * 1000).unref();

let tabelSiap = null;
function siapkanTabel() {
  if (!tabelSiap) {
    tabelSiap = pool.query(`CREATE TABLE IF NOT EXISTS reset_password (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      id_user    INT NOT NULL,
      token_hash CHAR(64) NOT NULL,
      kadaluarsa DATETIME NOT NULL,
      dipakai    TINYINT(1) NOT NULL DEFAULT 0,
      dibuat     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_reset_token (token_hash),
      INDEX idx_reset_user (id_user)
    ) ENGINE=InnoDB`).catch((e) => { tabelSiap = null; throw e; });
  }
  return tabelSiap;
}
router.use(wrap(async (req, res, next) => { await siapkanTabel(); next(); }));

const TIDAK_VALID = 'Tautan tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.';

async function cariToken(token) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const [[r]] = await pool.query(
    'SELECT id, id_user FROM reset_password WHERE token_hash = ? AND dipakai = 0 AND kadaluarsa > NOW()', [sha256(token)]);
  return r || null;
}

router.post('/lupa-password', wrap(async (req, res) => {
  const email = text((req.body || {}).email).toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Format email tidak valid');
  if (!dalamBatas(`ip:${req.ip}`, 10, 15 * 60 * 1000)) throw new HttpError(429, 'Terlalu banyak permintaan. Coba lagi beberapa menit lagi.');

  // jawaban selalu sama, apa pun hasilnya (tidak membocorkan email mana yang terdaftar)
  const jawab = { message: `Jika email terdaftar, tautan untuk membuat password baru sudah dikirim. Cek kotak masuk dan folder spam. Tautan berlaku ${MASA_BERLAKU_MENIT} menit.` };
  if (!dalamBatas(`email:${email}`, 3, 15 * 60 * 1000)) { catat(`${email}: ditahan, sudah 3 permintaan dalam 15 menit (tunggu lalu coba lagi)`); return res.json(jawab); }

  const [[u]] = await pool.query('SELECT id_user, nama_lengkap, email FROM users WHERE LOWER(email) = ? AND tamu = 0', [email]);
  if (!u) catat(`${email}: TIDAK ditemukan di tabel users (atau akun tamu), jadi tidak ada email yang dikirim`);
  if (u) {
    catat(`${email}: akun ditemukan, membuat tautan dan mengirim email...`);
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query('DELETE FROM reset_password WHERE id_user = ?', [u.id_user]); // tautan lama dibatalkan
    await pool.query(
      `INSERT INTO reset_password (id_user, token_hash, kadaluarsa) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ${MASA_BERLAKU_MENIT} MINUTE))`,
      [u.id_user, sha256(token)]);
    const link = `${frontendUrl()}/reset-password?token=${token}`;
    const nama = u.nama_lengkap || 'Pelanggan';
    // dikirim tanpa ditunggu supaya waktu respons sama untuk email terdaftar maupun tidak
    kirimEmail({
      to: u.email,
      subject: `Atur ulang password ${NAMA_KLINIK}`,
      text: `Halo ${nama},\n\nKami menerima permintaan untuk mengatur ulang password akun Anda di ${NAMA_KLINIK}.\nBuka tautan berikut untuk membuat password baru (berlaku ${MASA_BERLAKU_MENIT} menit, hanya bisa dipakai sekali):\n\n${link}\n\nJika Anda tidak meminta ini, abaikan email ini. Password Anda tidak akan berubah.\n\n${NAMA_KLINIK}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#2b2023">
        <h2 style="color:#a24a5b;margin-bottom:4px">${esc(NAMA_KLINIK)}</h2>
        <p>Halo ${esc(nama)},</p>
        <p>Kami menerima permintaan untuk mengatur ulang password akun Anda. Klik tombol di bawah untuk membuat password baru. Tautan berlaku <b>${MASA_BERLAKU_MENIT} menit</b> dan hanya bisa dipakai sekali.</p>
        <p style="margin:24px 0"><a href="${link}" style="background:#a24a5b;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Buat Password Baru</a></p>
        <p style="font-size:13px;color:#6b5b60">Jika tombol tidak berfungsi, salin tautan ini ke browser:<br>${esc(link)}</p>
        <p style="font-size:13px;color:#6b5b60">Jika Anda tidak meminta ini, abaikan email ini. Password Anda tidak akan berubah.</p></div>`,
    }).then((r) => { if (r && r.terkirim) catat(`${u.email}: email BERHASIL dikirim lewat SMTP`); }).catch((err) => console.error('[LUPA PASSWORD] GAGAL mengirim email:', err.message));
  }
  res.json(jawab);
}));

router.get('/cek-token', wrap(async (req, res) => {
  if (!dalamBatas(`cek:${req.ip}`, 60, 15 * 60 * 1000)) throw new HttpError(429, 'Terlalu banyak permintaan.');
  res.json({ valid: !!(await cariToken(text(req.query.token))) });
}));

router.post('/reset-password', wrap(async (req, res) => {
  if (!dalamBatas(`reset:${req.ip}`, 20, 15 * 60 * 1000)) throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
  const token = text((req.body || {}).token);
  const pw = String((req.body || {}).password ?? '');
  if (pw.length < 6) throw new HttpError(400, 'Password minimal 6 karakter');
  if (pw.length > 100) throw new HttpError(400, 'Password terlalu panjang');

  const r = await cariToken(token);
  if (!r) throw new HttpError(400, TIDAK_VALID);
  const [tandai] = await pool.query('UPDATE reset_password SET dipakai = 1 WHERE id = ? AND dipakai = 0', [r.id]); // sekali pakai
  if (!tandai.affectedRows) throw new HttpError(400, TIDAK_VALID);

  await pool.query('UPDATE users SET password = ? WHERE id_user = ? AND tamu = 0', [hashPassword(pw), r.id_user]);
  await pool.query('DELETE FROM reset_password WHERE id_user = ?', [r.id_user]);

  const [[u]] = await pool.query('SELECT nama_lengkap, email FROM users WHERE id_user = ?', [r.id_user]);
  if (u && u.email) {
    kirimEmail({
      to: u.email,
      subject: `Password ${NAMA_KLINIK} berhasil diubah`,
      text: `Halo ${u.nama_lengkap || 'Pelanggan'},\n\nPassword akun Anda baru saja diubah. Jika ini bukan Anda, segera hubungi klinik.\n\n${NAMA_KLINIK}`,
    }).catch(() => {});
  }
  res.json({ message: 'Password berhasil diubah. Silakan masuk dengan password baru.' });
}));

module.exports = router;
