/**
 * Foto klinik: hero beranda, galeri, foto treatment, produk skincare, dan dokter.
 * Disimpan sebagai file di backend/uploads + satu tabel baru `media_foto` (tabel lama tidak diubah).
 *
 *   GET    /api/public/foto        peta semua foto (publik)
 *   GET    /api/uploads/<file>     file gambar (publik)
 *   PUT    /api/admin/foto         upload / ganti foto (admin)
 *   DELETE /api/admin/foto         hapus foto (admin)
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pool = require('../db');
const { HttpError } = require('../helpers');

const DIR = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(DIR, { recursive: true });

const MAX_BYTES = 3 * 1024 * 1024;
const MAX_GALERI = 6;
const JENIS = ['treatment', 'produk', 'dokter', 'hero', 'galeri'];
const REF = {
  treatment: ['treatments', 'id_treatment', ''],
  produk: ['skincare_products', 'id_product', ''],
  dokter: ['users', 'id_user', " AND role = 'dokter'"],
};

// bungkus handler async supaya error masuk ke penangan error Express
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

let tabelSiap = null;
function siapkanTabel() {
  if (!tabelSiap) {
    tabelSiap = pool.query(`CREATE TABLE IF NOT EXISTS media_foto (
      id     INT AUTO_INCREMENT PRIMARY KEY,
      jenis  VARCHAR(20) NOT NULL,
      id_ref INT NOT NULL DEFAULT 0,
      urutan INT NOT NULL DEFAULT 0,
      file   VARCHAR(80) NOT NULL,
      diubah DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_media (jenis, id_ref, urutan)
    ) ENGINE=InnoDB`).catch((e) => { tabelSiap = null; throw e; });
  }
  return tabelSiap;
}
const siap = wrap(async (req, res, next) => { await siapkanTabel(); next(); });

function hapusFile(nama) {
  if (!nama || !/^[a-z]+-[a-f0-9]{12}\.(jpg|png|webp)$/.test(nama)) return;
  fs.unlink(path.join(DIR, nama), () => {});
}

/** Baca data URL gambar, pastikan benar-benar JPEG/PNG/WebP dan ukurannya wajar */
function bacaGambar(dataUrl) {
  const s = String(dataUrl || '');
  const i = s.indexOf(';base64,');
  if (!s.startsWith('data:image/') || i < 0) throw new HttpError(400, 'File gambar tidak valid');
  const buf = Buffer.from(s.slice(i + 8), 'base64');
  if (buf.length < 100) throw new HttpError(400, 'File gambar tidak valid');
  if (buf.length > MAX_BYTES) throw new HttpError(413, 'Ukuran foto maksimal 3 MB');
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { buf, ext: 'jpg' };
  if (buf.slice(0, 4).toString('hex') === '89504e47') return { buf, ext: 'png' };
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return { buf, ext: 'webp' };
  throw new HttpError(400, 'Format foto harus JPG, PNG, atau WebP');
}

/** Rapikan jenis / id_ref / urutan dari request */
async function bacaSlot(src, cekRef = true) {
  const jenis = String(src.jenis || '');
  if (!JENIS.includes(jenis)) throw new HttpError(400, 'Jenis foto tidak valid');
  let idRef = 0;
  let urutan = 0;
  if (jenis === 'galeri') {
    urutan = Number.parseInt(src.urutan, 10);
    if (!(urutan >= 0 && urutan < MAX_GALERI)) throw new HttpError(400, `Galeri maksimal ${MAX_GALERI} foto`);
  } else if (jenis !== 'hero') {
    idRef = Number.parseInt(src.id_ref, 10);
    if (!(idRef > 0)) throw new HttpError(400, 'Data yang dipilih tidak valid');
    if (cekRef) {
      const [tabel, kolom, extra] = REF[jenis];
      const [[ada]] = await pool.query(`SELECT 1 AS ok FROM ${tabel} WHERE ${kolom} = ?${extra}`, [idRef]);
      if (!ada) throw new HttpError(404, 'Data tidak ditemukan');
    }
  }
  return { jenis, idRef, urutan };
}

// ---------- publik ----------
const publicRouter = express.Router();
publicRouter.get('/', siap, wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT jenis, id_ref, urutan, file FROM media_foto ORDER BY urutan');
  const out = { treatment: {}, produk: {}, dokter: {}, hero: null, galeri: [] };
  for (const r of rows) {
    if (r.jenis === 'hero') out.hero = r.file;
    else if (r.jenis === 'galeri') out.galeri.push(r.file);
    else if (out[r.jenis]) out[r.jenis][r.id_ref] = r.file;
  }
  res.set('Cache-Control', 'no-cache');
  res.json(out);
}));

// ---------- simpan / hapus (dipakai admin dan dokter) ----------
async function simpanFoto(slot, dataUrl) {
  await siapkanTabel();
  const { buf, ext } = bacaGambar(dataUrl);
  const nama = `${slot.jenis}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const [[lama]] = await pool.query('SELECT file FROM media_foto WHERE jenis = ? AND id_ref = ? AND urutan = ?', [slot.jenis, slot.idRef, slot.urutan]);
  await fs.promises.writeFile(path.join(DIR, nama), buf);
  await pool.query(
    'INSERT INTO media_foto (jenis, id_ref, urutan, file) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE file = VALUES(file), diubah = NOW()',
    [slot.jenis, slot.idRef, slot.urutan, nama]);
  if (lama) hapusFile(lama.file);
  return nama;
}

async function hapusFoto(slot) {
  await siapkanTabel();
  const [[lama]] = await pool.query('SELECT file FROM media_foto WHERE jenis = ? AND id_ref = ? AND urutan = ?', [slot.jenis, slot.idRef, slot.urutan]);
  if (lama) {
    await pool.query('DELETE FROM media_foto WHERE jenis = ? AND id_ref = ? AND urutan = ?', [slot.jenis, slot.idRef, slot.urutan]);
    hapusFile(lama.file);
  }
}

// ---------- admin ----------
const adminRouter = express.Router();
adminRouter.put('/', wrap(async (req, res) => {
  const slot = await bacaSlot(req.body || {});
  const file = await simpanFoto(slot, (req.body || {}).data);
  res.json({ message: 'Foto disimpan', file });
}));

adminRouter.delete('/', wrap(async (req, res) => {
  const slot = await bacaSlot(req.query || {}, false); // boleh menghapus foto milik data yang sudah terhapus
  await hapusFoto(slot);
  res.json({ message: 'Foto dihapus' });
}));

// file gambar (nama file acak & unik, jadi aman di-cache lama)
const files = express.static(DIR, {
  index: false,
  maxAge: '30d',
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
});

module.exports = { publicRouter, adminRouter, files, simpanFoto, hapusFoto };
