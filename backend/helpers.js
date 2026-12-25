const crypto = require('crypto');
const C = require('./config');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ---------- Password (scrypt bawaan Node) ----------
function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(plain, stored) {
  if (!stored) return false;
  if (stored.startsWith('scrypt$')) {
    const [, salt, hash] = stored.split('$');
    const test = crypto.scryptSync(String(plain), salt, 64);
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), test);
  }
  return String(plain) === stored; // password lama (plain text) tetap bisa login
}

// ---------- Token login (HMAC-SHA256) ----------
function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', C.secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function verifyToken(token) {
  try {
    const [body, sig] = String(token || '').split('.');
    if (!body || !sig) return null;
    const expected = crypto.createHmac('sha256', C.secret).update(body).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    return payload.exp > Date.now() ? payload : null;
  } catch {
    return null;
  }
}
const bearer = (req) => {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : '';
};
/** Middleware: hanya role tertentu yang boleh lewat. Contoh: requireRole('admin') */
const requireRole = (...roles) => (req, res, next) => {
  const payload = verifyToken(bearer(req));
  if (!payload) return res.status(401).json({ message: 'Sesi berakhir, silakan login kembali.' });
  if (!roles.includes(payload.role)) return res.status(403).json({ message: 'Anda tidak memiliki akses ke fitur ini.' });
  req.auth = payload;
  next();
};
/** Baca token jika ada (untuk endpoint publik yang bisa lebih pintar saat user login) */
const optionalAuth = (req) => verifyToken(bearer(req));

// ---------- Validasi ----------
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(s || ''));
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || ''));
const text = (v) => (v === undefined || v === null ? '' : String(v).trim());
function int(v, label, { min = 0 } = {}) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min) throw new HttpError(400, `${label} harus berupa bilangan bulat >= ${min}`);
  return n;
}
function money(v, label) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new HttpError(400, `${label} harus berupa angka >= 0`);
  return n;
}
function need(value, label) {
  const v = text(value);
  if (!v) throw new HttpError(400, `${label} wajib diisi`);
  return v;
}

// ---------- No. HP: 0812..., +62812..., 62812... -> 0812...
function normPhone(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('62')) d = '0' + d.slice(2);
  else if (d.startsWith('8')) d = '0' + d;
  return d;
}
const isPhone = (v) => { const d = normPhone(v); return d.length >= 9 && d.length <= 15 && d.startsWith('0'); };

// ---------- Tanggal & jam (waktu LOKAL server) ----------
const p2 = (n) => String(n).padStart(2, '0');
const fmtDate = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const todayLocal = () => fmtDate(new Date());
const nowStamp = () => { const d = new Date(); return `${fmtDate(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; };
const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const toMin = (t) => { const [h, m] = String(t).split(':'); return Number(h) * 60 + Number(m); };
const fromMin = (n) => `${p2(Math.floor(n / 60))}:${p2(n % 60)}`;
const weekdayOf = (dateStr) => { const [y, m, d] = dateStr.split('-').map(Number); return new Date(y, m - 1, d).getDay(); }; // 0=Minggu
const addDays = (dateStr, n) => { const [y, m, d] = dateStr.split('-').map(Number); return fmtDate(new Date(y, m - 1, d + n)); };
const monthStart = () => { const d = new Date(); return fmtDate(new Date(d.getFullYear(), d.getMonth(), 1)); };

module.exports = {
  HttpError, hashPassword, verifyPassword, signToken, verifyToken, requireRole, optionalAuth,
  isDate, isTime, isEmail, normPhone, isPhone, text, int, money, need,
  todayLocal, nowStamp, nowMinutes, toMin, fromMin, weekdayOf, addDays, monthStart, fmtDate,
};
