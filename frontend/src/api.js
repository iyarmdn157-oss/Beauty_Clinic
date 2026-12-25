import axios from 'axios';

// Alamat backend. Bisa diganti lewat file .env: VITE_API_URL=http://localhost:5000/api
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL: API_URL });

// Sisipkan token login ke setiap request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Jika token kedaluwarsa/tidak valid -> paksa login ulang
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.includes('/login');
    if (err.response?.status === 401 && !isLogin) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/masuk';
    }
    return Promise.reject(err);
  },
);

// Ambil pesan error yang ramah dari response backend
export function errMsg(err, fallback = 'Terjadi kesalahan, coba lagi.') {
  if (err.code === 'ERR_NETWORK') return 'Tidak dapat terhubung ke server. Pastikan backend (node server.js) dan MySQL Laragon sudah berjalan.';
  return err.response?.data?.message || fallback;
}

export default api;
