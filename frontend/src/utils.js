import {
  TREATMENT_FALLBACK, PRODUCT_FALLBACK, BOOKING_CANCEL_LEAD_MIN, STATUS_TREATMENT, STATUS_ORDER_PICKUP, STATUS_ORDER_SHIP, STATUS_ACTIVE,
} from './config';
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

// '2026-12-14' -> '14 Des 2026' (tanpa new Date agar tidak bergeser zona waktu)
export function formatDate(str, long = false) {
  if (!str) return '-';
  const [y, m, d] = String(str).slice(0, 10).split('-');
  if (!y || !m || !d) return str;
  return `${Number(d)} ${(long ? BULAN_PANJANG : BULAN)[Number(m) - 1]} ${y}`;
}
export function formatMonth(ym) {
  const [y, m] = ym.split('-');
  return `${BULAN[Number(m) - 1]} ${String(y).slice(2)}`;
}
export function formatNow() {
  const n = new Date();
  const p = (x) => String(x).padStart(2, '0');
  return `${n.getDate()} ${BULAN_PANJANG[n.getMonth()]} ${n.getFullYear()}, ${p(n.getHours())}:${p(n.getMinutes())} WIB`;
}

// 'YYYY-MM-DD' berdasarkan jam LOKAL (toISOString memakai UTC dan bisa mundur 1 hari di WIB)
export function toISODate(d = new Date()) {
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const initials = (name = '') =>
  name.replace(/^(dr\.?|drg\.?)\s+/i, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export const statusClass = (s) => ({ Selesai: 'st-success', Reservasi: 'st-warning', Diproses: 'st-warning', Dikirim: 'st-gold', Batal: 'st-danger' }[s] || 'st-muted');
export const payClass = (s) => (s === 'Lunas' ? 'st-success' : 'st-warning');

/**
 * Cetak dokumen tertentu saja.
 * mode  : 'invoice' | 'report' -> menambah class pada <body> yang dipakai @media print di index.css
 * page  : ukuran kertas CSS, mis. 'A5 portrait; margin: 8mm'
 */
export function printDocument(mode, page) {
  const style = document.createElement('style');
  style.textContent = `@page { size: ${page}; }`;
  document.head.appendChild(style);
  document.body.classList.add(`print-${mode}`);
  const cleanup = () => {
    document.body.classList.remove(`print-${mode}`);
    style.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  setTimeout(() => window.print(), 80);
}

// ---------- Tambahan untuk website pasien, jadwal & booking ----------

export const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // tampilan Senin → Minggu
export const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
export const rangeJam = (t) => (t.jam_mulai ? `${t.jam_mulai} – ${t.jam_selesai}` : '-');
export const tanggalJam = (t) => `${formatDate(t.tanggal_transaksi)}${t.jam_mulai ? `, ${t.jam_mulai}` : ''}`;

export function treatmentInfo(t) {
  const fb = TREATMENT_FALLBACK[t.kategori] || TREATMENT_FALLBACK.default;
  const manfaat = lines(t.manfaat);
  return { deskripsi: t.deskripsi || fb.deskripsi, manfaat: manfaat.length ? manfaat : fb.manfaat };
}
export const productInfo = (p) => ({
  deskripsi: p.deskripsi || PRODUCT_FALLBACK.deskripsi,
  cara_pakai: p.cara_pakai || PRODUCT_FALLBACK.cara_pakai,
  komposisi: lines((p.komposisi || '').replace(/,\s*/g, '\n')),
});
export const stokInfo = (stok, limit = 5) =>
  stok <= 0 ? { text: 'Stok habis', cls: 'st-danger' } : stok <= limit ? { text: `Tersisa ${stok}`, cls: 'st-warning' } : { text: `Stok ${stok}`, cls: 'st-success' };

// apakah booking masih bisa dibatalkan pasien (selaras dengan aturan backend)
export function canCancel(t) {
  if (!['Reservasi', 'Diproses'].includes(t.status)) return false;
  if (t.status_bayar === 'Lunas') return false; // sudah dibayar: refund lewat klinik
  if (!t.jam_mulai) return true;
  const date = String(t.tanggal_transaksi).slice(0, 10);
  const today = toISODate();
  if (date > today) return true;
  if (date < today) return false;
  const [h, m] = t.jam_mulai.split(':').map(Number);
  const now = new Date();
  return h * 60 + m >= now.getHours() * 60 + now.getMinutes() + BOOKING_CANCEL_LEAD_MIN;
}

// 'YYYY-MM-DD' + n hari -> 'YYYY-MM-DD' (jam lokal)
export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return toISODate(new Date(y, m - 1, d + n));
}

// ---------- Pesanan produk (tanpa treatment) & tampilan status ----------
export const isOrder = (t) => !t.id_treatment;
export const statusLabel = (t) => t.status;
export const isShip = (t) => t.metode_ambil === 'Kirim ke alamat';
export const isActive = (t) => STATUS_ACTIVE.includes(t.status);
/** Status yang boleh dipilih untuk sebuah transaksi: treatment vs pesanan (ambil / kirim) */
export const statusOptions = (t) => (!isOrder(t) ? STATUS_TREATMENT : isShip(t) ? STATUS_ORDER_SHIP : STATUS_ORDER_PICKUP);
