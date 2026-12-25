/** Notifikasi di akun pasien. Kegagalan menulis notifikasi TIDAK boleh menggagalkan proses utama. */
const pool = require('./db');

async function kirim(idUser, judul, isi, tautan = '/akun') {
  try {
    if (!idUser) return;
    await pool.query('INSERT INTO notifikasi (id_user, judul, isi, tautan) VALUES (?, ?, ?, ?)', [idUser, String(judul).slice(0, 100), String(isi).slice(0, 255), tautan]);
  } catch (err) {
    console.error('Gagal menyimpan notifikasi:', err.message);
  }
}
module.exports = { kirim };
