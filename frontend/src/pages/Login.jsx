import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { getUser, homeFor, isLoggedIn, saveSession } from '../auth';
import { CLINIC } from '../config';

const DEMO = [
  { label: 'Admin', email: 'admin@clinic.com', password: 'admin123', icon: 'bi-shield-lock' },
  { label: 'Dokter', email: 'amelia@clinic.com', password: '123456', icon: 'bi-heart-pulse' },
  { label: 'Pasien', email: 'siti@mail.com', password: '123456', icon: 'bi-person-heart' },
];

/** Halaman masuk untuk semua peran. Setelah login diarahkan otomatis sesuai peran. */
export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');

  if (isLoggedIn()) return <Navigate to={next && getUser().role === 'pasien' ? next : homeFor(getUser().role)} replace />;

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/login', { email, password });
      saveSession(res.data.user, res.data.token);
      const role = res.data.user.role;
      navigate(next && role === 'pasien' ? next : homeFor(role));
    } catch (err) {
      setError(errMsg(err, 'Login gagal'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <section className="login-hero">
        <span className="ring r1" /><span className="ring r2" /><span className="ring r3" />
        <Link to="/" className="d-flex align-items-center gap-3 text-white text-decoration-none">
          <div className="brand-logo" style={{ background: 'rgba(255,255,255,.2)', boxShadow: 'none' }}><i className="bi bi-stars" /></div>
          <div className="lh-1">
            <div className="font-serif fs-5 fw-bold">Aesthetic</div>
            <small style={{ letterSpacing: 2, textTransform: 'uppercase', opacity: 0.85 }}>Beauty Clinic</small>
          </div>
        </Link>

        <div>
          <p className="text-uppercase mb-2" style={{ letterSpacing: 3, opacity: 0.85, fontSize: '0.75rem' }}>Luxury Skin Care</p>
          <h1 className="font-serif mb-3">Kulit sehat,<br />percaya diri,<br />bercahaya.</h1>
          <p style={{ maxWidth: 440, opacity: 0.9 }}>Masuk untuk booking treatment, memantau jadwal praktik, atau mengelola klinik.</p>
          <div className="hero-feature"><span className="ico"><i className="bi bi-calendar-check" /></span><span>Booking online tanpa bentrok jadwal</span></div>
          <div className="hero-feature"><span className="ico"><i className="bi bi-heart-pulse" /></span><span>Dokter berpengalaman &amp; terpercaya</span></div>
          <div className="hero-feature"><span className="ico"><i className="bi bi-droplet-half" /></span><span>Skincare pilihan rekomendasi dokter</span></div>
        </div>
        <small style={{ opacity: 0.75 }}>{CLINIC.alamat}</small>
      </section>

      <section className="login-form-side">
        <div className="login-card">
          <div className="mobile-brand">
            <div className="brand-logo"><i className="bi bi-stars" /></div>
            <div className="lh-1"><div className="font-serif fw-bold">Aesthetic</div><small className="text-rose">BEAUTY CLINIC</small></div>
          </div>
          <h2 className="font-serif fw-bold mb-1">Selamat Datang</h2>
          <p className="text-muted mb-4">Masuk ke akun Anda (pasien, dokter, kasir, atau admin).</p>

          {next && <div className="alert alert-light border py-2 small"><i className="bi bi-info-circle me-1" />Silakan masuk dulu untuk melanjutkan booking.</div>}
          {error && (
            <div className="alert alert-danger d-flex gap-2 align-items-start py-2" role="alert">
              <i className="bi bi-exclamation-circle-fill" /><div>{error}</div>
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div className="mb-3">
              <label className="form-label">Email</label>
              <div className="input-icon">
                <i className="bi bi-envelope" />
                <input type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" required autoFocus />
              </div>
            </div>
            <div className="mb-4">
              <label className="form-label">Password</label>
              <div className="input-icon">
                <i className="bi bi-lock" />
                <input type={showPw ? 'text' : 'password'} className="form-control" style={{ paddingRight: '2.6rem' }} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
                <button type="button" className="btn p-0 border-0" onClick={() => setShowPw(!showPw)}
                  style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} aria-label="Tampilkan password">
                  <i className={`bi ${showPw ? 'bi-eye-slash' : 'bi-eye'}`} />
                </button>
              </div>
            </div>
            <button type="submit" className="btn btn-clinic w-100 py-2 fw-semibold" disabled={loading}>
              {loading ? <><span className="spinner-border spinner-border-sm me-2" />Memproses...</> : <>Masuk <i className="bi bi-arrow-right ms-1" /></>}
            </button>
          </form>

          <div className="text-center mt-3 small">Belum punya akun? <Link to={`/daftar${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="fw-semibold">Daftar sebagai pasien</Link></div>
          <div className="text-center mt-2 small"><Link to="/lupa-password" className="fw-semibold">Lupa password?</Link></div>
          <div className="text-center mt-3"><Link to="/" className="small text-muted"><i className="bi bi-arrow-left me-1" />Kembali ke website</Link></div>
        </div>
      </section>
    </div>
  );
}