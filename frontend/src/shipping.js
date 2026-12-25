import { useEffect, useState } from 'react';
import api from './api';

/** Daftar wilayah & tarif ongkir (diatur di backend/config.js) */
export function useShipping() {
  const [list, setList] = useState([]);
  useEffect(() => { api.get('/public/shipping-config').then((r) => setList(r.data)).catch(() => {}); }, []);
  return list;
}
