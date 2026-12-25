import { useEffect, useState } from 'react';
import api from '../api';
import ArtTile from './ArtTile';
import { initials } from '../utils';
import './foto.css';

/* Peta foto dimuat sekali lalu dipakai bersama semua komponen. */
const KOSONG = { treatment: {}, produk: {}, dokter: {}, hero: null, galeri: [] };
let cache = null;
let inflight = null;
const pelanggan = new Set();

export function fotoUrl(file) {
  if (!file) return '';
  const base = String(api.defaults?.baseURL || '/api').replace(/\/+$/, '');
  return `${base}/uploads/${file}`;
}

function muat(paksa) {
  if (inflight) return inflight;
  if (cache && !paksa) return Promise.resolve(cache);
  inflight = api.get('/public/foto')
    .then((r) => ({ ...KOSONG, ...r.data }))
    .catch(() => cache || KOSONG) // kalau gagal, situs tetap tampil dengan ilustrasi bawaan
    .then((d) => { cache = d; inflight = null; pelanggan.forEach((fn) => fn(d)); return d; });
  return inflight;
}

export const refreshFoto = () => muat(true);

export function useFoto() {
  const [data, setData] = useState(cache || KOSONG);
  useEffect(() => {
    pelanggan.add(setData);
    muat(false);
    return () => { pelanggan.delete(setData); };
  }, []);
  return data;
}

/** Foto treatment / produk. Kalau belum ada fotonya, tampil ilustrasi bawaan (ArtTile). */
export function Photo({ jenis, id, kategori, className = '', alt = '' }) {
  const foto = useFoto();
  const file = foto[jenis]?.[id];
  const [rusak, setRusak] = useState(false);
  useEffect(() => { setRusak(false); }, [file]);
  if (!file || rusak) return <ArtTile kategori={kategori} className={className} />;
  return <img src={fotoUrl(file)} alt={alt} loading="lazy" className={`photo-tile ${jenis === 'produk' ? 'produk' : ''} ${className}`} onError={() => setRusak(true)} />;
}

/** Foto dokter. Tanpa foto: inisial seperti sebelumnya. ukuran = 'besar' | 'kecil' | 'profil' */
export function DokterFoto({ d, ukuran = 'kecil' }) {
  const foto = useFoto();
  const file = foto.dokter?.[d.id_user];
  const [rusak, setRusak] = useState(false);
  useEffect(() => { setRusak(false); }, [file]);
  if (!file || rusak) return <span className="avatar doctor" style={ukuran === 'profil' ? { width: 140, height: 140, fontSize: '2.6rem', margin: '0 auto 14px' } : undefined}>{initials(d.nama_lengkap)}</span>;
  return <img src={fotoUrl(file)} alt={d.nama_lengkap} loading="lazy" className={`dokter-foto ${ukuran}`} onError={() => setRusak(true)} />;
}
