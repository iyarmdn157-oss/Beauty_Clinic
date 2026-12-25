import { useSyncExternalStore } from 'react';
import api from './api';
import { getUser } from './auth';

// Penyimpanan kecil bersama: daftar id produk wishlist milik pasien yang sedang login
let ids = new Set();
let loaded = false;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

export function muatWishlist() {
  if (loaded || getUser()?.role !== 'pasien') return;
  loaded = true;
  api.get('/patient/wishlist').then((r) => { ids = new Set(r.data.map((p) => p.id_product)); emit(); }).catch(() => { loaded = false; });
}
export async function toggleWishlist(id) {
  const r = await api.post(`/patient/wishlist/${id}`);
  ids = new Set(ids);
  if (r.data.aktif) ids.add(id); else ids.delete(id);
  emit();
  return r.data.aktif;
}
export function resetWishlist() { ids = new Set(); loaded = false; emit(); }
export function useWishlistIds() {
  muatWishlist();
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ids);
}
