// Integrasi Midtrans Snap (pembayaran online: QRIS, Virtual Account, e-wallet, kartu).
// Kunci API dibaca dari environment variable (lihat config.js). Tanpa kunci, fitur online otomatis nonaktif
// dan website hanya menawarkan "Bayar di Kasir".
const crypto = require('crypto');
const pool = require('./db');
const C = require('./config');
const { HttpError, nowStamp } = require('./helpers');

const P = C.payment;
const enabled = () => !!(P.serverKey && P.clientKey);
const snapBase = () => P.snapUrl || (P.production ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com');
const apiBase = () => P.apiUrl || (P.production ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com');
const authHeader = () => `Basic ${Buffer.from(`${P.serverKey}:`).toString('base64')}`;

/** Metode yang boleh dipilih pengunjung (tergantung apakah Midtrans aktif) */
function allowedMethods() {
  const on = enabled();
  return {
    online: on,
    booking: on ? ['Online', 'Kasir'] : ['Kasir'],
    pickup: on ? ['Online', 'Kasir'] : ['Kasir'],
    shipping: on ? ['Online'] : ['Transfer'], // tanpa gateway: transfer manual, diverifikasi admin
    payTimeoutMin: C.onlinePayTimeoutMin,
  };
}

async function call(url, options = {}) {
  let res;
  try {
    res = await fetch(url, { ...options, headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: authHeader(), ...options.headers } });
  } catch (err) {
    throw new HttpError(502, 'Tidak dapat terhubung ke layanan pembayaran. Coba lagi beberapa saat lagi.');
  }
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

/** Buat transaksi Snap -> { token, redirect_url } */
async function createSnap(trx, orderId) {
  if (!enabled()) throw new HttpError(503, 'Pembayaran online belum diaktifkan. Silakan bayar di kasir klinik.');
  const items = [];
  const qty = Number(trx.qty_product || 0);
  if (trx.id_treatment) items.push({ id: `TR-${trx.id_treatment}`, name: String(trx.nama_treatment).slice(0, 50), price: Math.round(Number(trx.harga_treatment)), quantity: 1 });
  if (trx.id_product && qty > 0) items.push({ id: `PR-${trx.id_product}`, name: String(trx.nama_produk).slice(0, 50), price: Math.round(Number(trx.harga_produk)), quantity: qty });
  if (Number(trx.ongkir) > 0) items.push({ id: 'ONGKIR', name: 'Ongkos kirim', price: Math.round(Number(trx.ongkir)), quantity: 1 });
  const gross = Math.round(Number(trx.total_bayar));
  const body = {
    transaction_details: { order_id: orderId, gross_amount: gross },
    customer_details: { first_name: String(trx.nama_pasien).slice(0, 50), phone: trx.hp_pasien || undefined },
    expiry: { unit: 'minutes', duration: C.onlinePayTimeoutMin },
  };
  if (items.length && items.reduce((s, i) => s + i.price * i.quantity, 0) === gross) body.item_details = items;
  const { status, data } = await call(`${snapBase()}/snap/v1/transactions`, { method: 'POST', body: JSON.stringify(body) });
  if (status >= 300 || !data.token) {
    console.error('Midtrans Snap error:', status, data);
    throw new HttpError(502, 'Gagal membuat pembayaran online. Silakan coba lagi atau bayar di kasir klinik.');
  }
  return data;
}

/** Status terbaru sebuah order di Midtrans (null bila belum ada) */
async function fetchStatus(orderId) {
  const { status, data } = await call(`${apiBase()}/v2/${encodeURIComponent(orderId)}/status`);
  if (status === 404 || String(data.status_code) === '404') return null;
  if (status >= 500) throw new HttpError(502, 'Layanan pembayaran sedang bermasalah. Coba lagi nanti.');
  return data;
}

/** Keaslian notifikasi: sha512(order_id + status_code + gross_amount + serverKey) */
function validSignature(n) {
  const expected = crypto.createHash('sha512').update(`${n.order_id}${n.status_code}${n.gross_amount}${P.serverKey}`).digest('hex');
  const got = String(n.signature_key || '');
  return got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

/** Terapkan status dari Midtrans ke transaksi. Mengembalikan 'paid' | 'pending' | 'failed' */
async function applyNotification(trx, n) {
  const ts = n.transaction_status;
  const paid = ts === 'settlement' || (ts === 'capture' && (!n.fraud_status || n.fraud_status === 'accept'));
  if (paid) {
    if (Math.round(Number(n.gross_amount)) !== Math.round(Number(trx.total_bayar))) {
      console.error(`Midtrans: nominal tidak cocok untuk ${trx.kode_invoice} (${n.gross_amount} vs ${trx.total_bayar})`);
      return 'failed';
    }
    const [up] = await pool.query(
      `UPDATE transactions SET status_bayar = 'Lunas', metode_bayar = 'Online', kanal_bayar = ?, dibayar_pada = COALESCE(dibayar_pada, ?)
       WHERE id_transaction = ? AND status_bayar <> 'Lunas'`, [String(n.payment_type || 'online').slice(0, 30), nowStamp(), trx.id_transaction]);
    if (up.affectedRows) await require('./notif').kirim(trx.id_pasien, 'Pembayaran diterima', `Pembayaran ${trx.kode_invoice} sudah lunas. Terima kasih!`);
    return 'paid';
  }
  if (['pending'].includes(ts)) return 'pending';
  return 'failed'; // deny / cancel / expire / failure
}

module.exports = { enabled, snapBase, allowedMethods, createSnap, fetchStatus, validSignature, applyNotification };
