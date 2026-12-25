// Login (semua peran) & pendaftaran akun pasien
const router = require('express').Router();
const pool = require('../db');
const C = require('../config');
const { HttpError, hashPassword, verifyPassword, signToken, text, need, isEmail, normPhone, isPhone } = require('../helpers');

const publicUser = (u) => ({ id_user: u.id_user, nama_lengkap: u.nama_lengkap, email: u.email, role: u.role });
const tokenFor = (u) => signToken({ id: u.id_user, role: u.role, exp: Date.now() + C.tokenTtlMs });

router.post('/login', async (req, res) => {
  const email = text(req.body.email).toLowerCase();
  const password = text(req.body.password);
  if (!email || !password) throw new HttpError(400, 'Email dan password wajib diisi');

  const [rows] = await pool.query('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
  const user = rows[0];
  if (!user || !verifyPassword(password, user.password)) throw new HttpError(401, 'Email atau password salah!');

  // upgrade otomatis password lama (plain) menjadi hash
  if (!user.password.startsWith('scrypt$')) {
    try { await pool.query('UPDATE users SET password = ? WHERE id_user = ?', [hashPassword(password), user.id_user]); }
    catch (e) { console.warn('Gagal meng-hash password lama:', e.message); }
  }
  res.json({ message: 'Login berhasil', user: publicUser(user), token: tokenFor(user) });
});

router.post('/register', async (req, res) => {
  const nama = need(req.body.nama_lengkap, 'Nama lengkap');
  const email = need(req.body.email, 'Email').toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Format email tidak valid');
  const password = text(req.body.password);
  if (password.length < 6) throw new HttpError(400, 'Password minimal 6 karakter');
  const hp = need(req.body.no_hp, 'No. HP');
  if (!isPhone(hp)) throw new HttpError(400, 'No. HP tidak valid (contoh: 081234567890)');
  const alamat = text(req.body.alamat) || null;

  // Jika email/no. HP ini pernah dipakai booking sebagai TAMU, akun tamu itu "diklaim" agar riwayatnya tersambung.
  const [byEmail] = await pool.query('SELECT id_user, no_hp, role, tamu FROM users WHERE LOWER(email) = ?', [email]);
  let guest = null;
  if (byEmail.length) {
    const u = byEmail[0];
    if (!(u.role === 'pasien' && u.tamu)) throw new HttpError(409, 'Email sudah terdaftar. Silakan masuk.');
    if (normPhone(u.no_hp) !== normPhone(hp)) {
      throw new HttpError(409, 'Email ini pernah dipakai untuk booking sebagai tamu. Gunakan No. HP yang sama dengan saat booking agar riwayat Anda tersambung.');
    }
    guest = u;
  } else {
    const [byPhone] = await pool.query(
      `SELECT id_user FROM users WHERE role = 'pasien' AND tamu = 1
       AND REPLACE(REPLACE(REPLACE(REPLACE(no_hp, ' ', ''), '-', ''), '+', ''), '.', '') IN (?, ?) LIMIT 1`, [normPhone(hp), `62${normPhone(hp).slice(1)}`]);
    guest = byPhone[0] || null;
  }

  if (guest) {
    await pool.query('UPDATE users SET nama_lengkap = ?, email = ?, password = ?, no_hp = ?, alamat = COALESCE(?, alamat), tamu = 0 WHERE id_user = ?',
      [nama, email, hashPassword(password), normPhone(hp), alamat, guest.id_user]);
    const user = { id_user: guest.id_user, nama_lengkap: nama, email, role: 'pasien' };
    return res.status(201).json({ message: 'Akun berhasil dibuat. Riwayat booking Anda sebelumnya sudah tersambung.', user, token: tokenFor(user) });
  }

  const [r] = await pool.query(
    "INSERT INTO users (nama_lengkap, email, password, no_hp, alamat, role) VALUES (?, ?, ?, ?, ?, 'pasien')",
    [nama, email, hashPassword(password), normPhone(hp), alamat]);
  const user = { id_user: r.insertId, nama_lengkap: nama, email, role: 'pasien' };
  res.status(201).json({ message: 'Akun berhasil dibuat', user, token: tokenFor(user) });
});

module.exports = router;
