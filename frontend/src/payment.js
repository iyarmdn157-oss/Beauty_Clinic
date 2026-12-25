import { useEffect, useState } from 'react';
import api from './api';

/** Metode bayar yang tersedia untuk pengunjung (tergantung Midtrans aktif atau tidak) */
export function usePaymentConfig() {
  const [cfg, setCfg] = useState(null);
  useEffect(() => {
    api.get('/public/payment-config').then((r) => setCfg(r.data))
      .catch(() => setCfg({ online: false, booking: ['Kasir'], pickup: ['Kasir'], shipping: ['Transfer'] }));
  }, []);
  return cfg;
}

let snapPromise = null;
function loadSnap(snapUrl, clientKey) {
  if (window.snap) return Promise.resolve();
  if (!snapPromise) {
    snapPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `${snapUrl}/snap/snap.js`;
      s.setAttribute('data-client-key', clientKey);
      s.onload = resolve;
      s.onerror = () => { snapPromise = null; reject(new Error('Gagal memuat layanan pembayaran. Periksa koneksi internet Anda.')); };
      document.body.appendChild(s);
    });
  }
  return snapPromise;
}

/** Buka popup pembayaran Midtrans. Setelah ditutup/selesai, status dicek ke server dan hasilnya dikirim ke onDone(trx). */
export async function payOnline(trx, onDone) {
  const body = { kode: trx.kode_invoice, hp: trx.hp_pasien };
  const { data } = await api.post('/public/pay', body);
  await loadSnap(data.snapUrl, data.clientKey);
  const finish = async () => {
    try { onDone((await api.post('/public/pay/check', body)).data); } catch { /* status tetap dicek lewat tombol "Cek status" */ }
  };
  window.snap.pay(data.token, { onSuccess: finish, onPending: finish, onError: finish, onClose: finish });
}

export async function checkPayment(trx) {
  return (await api.post('/public/pay/check', { kode: trx.kode_invoice, hp: trx.hp_pasien })).data;
}
