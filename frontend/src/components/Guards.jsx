import { Link, Navigate, useLocation } from 'react-router-dom';
import { getUser, homeFor, isLoggedIn, roleLabel } from '../auth';

/** Halaman khusus pasien (booking, akun). Belum login -> diarahkan ke /masuk lalu kembali ke halaman semula. */
export function RequirePatient({ children, daftar = false }) {
  const { pathname, search } = useLocation();
  if (!isLoggedIn()) return <Navigate to={`${daftar ? '/daftar' : '/masuk'}?next=${encodeURIComponent(pathname + search)}`} replace />;
  const user = getUser();
  if (user.role !== 'pasien') {
    return (
      <div className="pub-container py-5">
        <div className="card-clinic card-body-pad text-center mx-auto" style={{ maxWidth: 520 }}>
          <i className="bi bi-person-lock fs-1 text-rose" />
          <h4 className="font-serif mt-2">Khusus Akun Pasien</h4>
          <p className="text-muted">Anda masuk sebagai <strong>{roleLabel(user.role)}</strong>. Fitur booking online hanya untuk akun pasien. Untuk mencatat booking pasien, gunakan menu Transaksi di panel admin.</p>
          <Link to={homeFor(user.role)} className="btn btn-clinic">Buka Panel {roleLabel(user.role)}</Link>
        </div>
      </div>
    );
  }
  return children;
}
