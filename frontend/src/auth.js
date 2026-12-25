export function getUser() {
  try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
}
export function isLoggedIn() {
  return !!(getUser() && localStorage.getItem('token'));
}
export function saveSession(user, token) {
  localStorage.setItem('user', JSON.stringify(user));
  localStorage.setItem('token', token);
}
export function clearSession() {
  localStorage.removeItem('user');
  localStorage.removeItem('token');
}
/** Halaman utama untuk setiap peran setelah login */
export const homeFor = (role) => (role === 'admin' ? '/admin/dashboard' : role === 'dokter' ? '/dokter/dashboard' : role === 'kasir' ? '/kasir/kunjungan' : '/');
export const roleLabel = (role) => ({ admin: 'Admin', dokter: 'Dokter', kasir: 'Kasir', pasien: 'Pasien' }[role] || role);
