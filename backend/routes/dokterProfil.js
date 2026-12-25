/**
 * Profil dokter: dokter mengelola sendiri data diri, pengalaman, dan fotonya.
 * Pasien melihat hasilnya di halaman /dokter-kami/:id.
 *
 *   GET  /api/doctor/profil          profil milik dokter yang login
 *   PUT  /api/doctor/profil          simpan profil sendiri
 *   PUT  /api/doctor/profil/foto     unggah / ganti foto sendiri
 *   DELETE /api/doctor/profil/foto   hapus foto sendiri
 *   GET  /api/public/dokter-profil/:id   profil publik (untuk pasien)
 */
const express = require('express');
const pool = require('../db');
const { HttpError, need } = require('../helpers');
const media = require('./media');

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

let tabelSiap = null;
function siapkanTabel() {
  if (!tabelSiap) {
    tabelSiap = pool.query(`CREATE TABLE IF NOT EXISTS profil_dokter (
      id_dokter        INT PRIMARY KEY,
      pengalaman_tahun INT NULL,
      bio              TEXT NULL,
      pendidikan       TEXT NULL,
      pengalaman       TEXT NULL,
      keahlian         TEXT NULL,
      diubah           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`).catch((e) => { tabelSiap = null; throw e; });
  }
  return tabelSiap;
}
const siap = wrap(async (req, res, next) => { await siapkanTabel(); next(); });

const str = (v) => String(v ?? '').trim();

/** Teks berbaris -> daftar rapi (maks 10 baris, tiap baris maks 150 karakter) */
function barisList(v) {
  return str(v).split(/\r?\n/).map((x) => x.trim().slice(0, 150)).filter(Boolean).slice(0, 10);
}
const keTeks = (v) => (v ? String(v).split('\n').filter(Boolean) : []);

// ---------- dokter (profil sendiri) ----------
const selfRouter = express.Router();
selfRouter.use(siap);

selfRouter.get('/', wrap(async (req, res) => {
  const id = req.auth.id;
  const [[u]] = await pool.query("SELECT id_user, nama_lengkap, email, no_hp, spesialisasi FROM users WHERE id_user = ? AND role = 'dokter'", [id]);
  if (!u) throw new HttpError(404, 'Akun dokter tidak ditemukan');
  const [[p]] = await pool.query('SELECT pengalaman_tahun, bio, pendidikan, pengalaman, keahlian FROM profil_dokter WHERE id_dokter = ?', [id]);
  res.json({
    id_user: u.id_user,
    nama_lengkap: u.nama_lengkap,
    email: u.email,
    no_hp: u.no_hp || '',
    spesialisasi: u.spesialisasi || '',
    pengalaman_tahun: p && p.pengalaman_tahun != null ? p.pengalaman_tahun : '',
    bio: (p && p.bio) || '',
    pendidikan: (p && p.pendidikan) || '',
    pengalaman: (p && p.pengalaman) || '',
    keahlian: (p && p.keahlian) || '',
  });
}));

selfRouter.put('/', wrap(async (req, res) => {
  const id = req.auth.id;
  const b = req.body || {};
  const nama = str(need(b.nama_lengkap, 'Nama lengkap')).slice(0, 100);
  const noHp = str(b.no_hp).slice(0, 20) || null;
  const spes = str(b.spesialisasi).slice(0, 100) || null;
  const rawTahun = str(b.pengalaman_tahun);
  const tahun = rawTahun === '' ? null : Number.parseInt(rawTahun, 10);
  if (tahun !== null && !(tahun >= 0 && tahun <= 60)) throw new HttpError(400, 'Lama pengalaman harus antara 0 dan 60 tahun');
  const bio = str(b.bio).slice(0, 1500) || null;
  const pendidikan = barisList(b.pendidikan).join('\n') || null;
  const pengalaman = barisList(b.pengalaman).join('\n') || null;
  const keahlian = barisList(b.keahlian).join('\n') || null;

  const [r] = await pool.query("UPDATE users SET nama_lengkap = ?, no_hp = ?, spesialisasi = ? WHERE id_user = ? AND role = 'dokter'", [nama, noHp, spes, id]);
  if (!r.affectedRows) throw new HttpError(404, 'Akun dokter tidak ditemukan');
  await pool.query(
    `INSERT INTO profil_dokter (id_dokter, pengalaman_tahun, bio, pendidikan, pengalaman, keahlian) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE pengalaman_tahun = VALUES(pengalaman_tahun), bio = VALUES(bio), pendidikan = VALUES(pendidikan), pengalaman = VALUES(pengalaman), keahlian = VALUES(keahlian)`,
    [id, tahun, bio, pendidikan, pengalaman, keahlian]);
  res.json({ message: 'Profil berhasil diperbarui', nama_lengkap: nama });
}));

selfRouter.put('/foto', wrap(async (req, res) => {
  const file = await media.simpanFoto({ jenis: 'dokter', idRef: req.auth.id, urutan: 0 }, (req.body || {}).data);
  res.json({ message: 'Foto disimpan', file });
}));

selfRouter.delete('/foto', wrap(async (req, res) => {
  await media.hapusFoto({ jenis: 'dokter', idRef: req.auth.id, urutan: 0 });
  res.json({ message: 'Foto dihapus' });
}));

// ---------- publik ----------
const publicRouter = express.Router();
publicRouter.get('/:id', siap, wrap(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!(id > 0)) throw new HttpError(404, 'Dokter tidak ditemukan');
  const [[u]] = await pool.query("SELECT id_user, nama_lengkap, spesialisasi FROM users WHERE id_user = ? AND role = 'dokter'", [id]);
  if (!u) throw new HttpError(404, 'Dokter tidak ditemukan');
  const [[p]] = await pool.query('SELECT pengalaman_tahun, bio, pendidikan, pengalaman, keahlian FROM profil_dokter WHERE id_dokter = ?', [id]);
  const [jadwal] = await pool.query(
    "SELECT hari, TIME_FORMAT(jam_mulai, '%H:%i') AS mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS selesai FROM jadwal_dokter WHERE id_dokter = ? ORDER BY hari", [id]);
  res.json({
    id_user: u.id_user,
    nama_lengkap: u.nama_lengkap,
    spesialisasi: u.spesialisasi || '',
    pengalaman_tahun: p && p.pengalaman_tahun != null ? p.pengalaman_tahun : null,
    bio: (p && p.bio) || '',
    pendidikan: keTeks(p && p.pendidikan),
    pengalaman: keTeks(p && p.pengalaman),
    keahlian: keTeks(p && p.keahlian),
    jadwal: jadwal.map((j) => ({ hari: HARI[j.hari], mulai: j.mulai, selesai: j.selesai })),
  });
}));

module.exports = { selfRouter, publicRouter };
