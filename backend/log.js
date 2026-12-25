/** Mencatat aktivitas penting admin. Kegagalan mencatat log TIDAK boleh menggagalkan proses utama. */
const pool = require('./db');

async function catat(req, aksi, keterangan = '') {
  try {
    const idUser = req?.auth?.id || null;
    let namaUser = req?.auth?.nama_lengkap || null;
    if (idUser && !namaUser) {
      const [[u]] = await pool.query('SELECT nama_lengkap FROM users WHERE id_user = ? LIMIT 1', [idUser]);
      namaUser = u?.nama_lengkap || null;
    }
    await pool.query(
      'INSERT INTO log_aktivitas (id_user, nama_user, aksi, keterangan) VALUES (?, ?, ?, ?)',
      [
        idUser,
        namaUser ? String(namaUser).slice(0, 100) : null,
        String(aksi || '').slice(0, 60),
        String(keterangan || '').slice(0, 500),
      ],
    );
  } catch (err) {
    console.error('Gagal mencatat log aktivitas:', err.message);
  }
}

module.exports = { catat };
