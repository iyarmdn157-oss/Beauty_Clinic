// Tugas berkala: membatalkan booking/pesanan ONLINE yang tidak dibayar sampai batas waktu (jadwal & stok kembali tersedia)
const pool = require('./db');
const C = require('./config');
const mt = require('./midtrans');
const { setTransactionStatus } = require('./scheduling');

async function expireUnpaidOnline() {
  const [rows] = await pool.query(
    `SELECT * FROM transactions
     WHERE metode_bayar = 'Online' AND status_bayar = 'Belum Bayar' AND sumber = 'online' AND status IN ('Reservasi', 'Diproses')
       AND dibuat_pada IS NOT NULL AND dibuat_pada < (NOW() - INTERVAL ? MINUTE)`, [C.onlinePayTimeoutMin + 2]); // +2 menit toleransi
  let dibatalkan = 0;
  for (const trx of rows) {
    try {
      if (mt.enabled() && trx.midtrans_order_id) { // jangan batalkan bila ternyata sudah dibayar tetapi webhook belum masuk
        const n = await mt.fetchStatus(trx.midtrans_order_id);
        if (n && (await mt.applyNotification(trx, n)) === 'paid') continue;
      }
      await setTransactionStatus(trx.id_transaction, 'Batal');
      dibatalkan += 1;
    } catch (err) {
      console.error(`Gagal memproses kedaluwarsa ${trx.kode_invoice}:`, err.message);
    }
  }
  return dibatalkan;
}

function startJobs() {
  const run = () => expireUnpaidOnline().then((n) => n && console.log(`  ${n} booking/pesanan online kedaluwarsa dibatalkan`)).catch((e) => console.error('Job kedaluwarsa gagal:', e.message));
  setInterval(run, 5 * 60 * 1000);
  run();
}
module.exports = { startJobs, expireUnpaidOnline };
