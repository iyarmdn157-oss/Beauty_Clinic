import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { getUser, homeFor, isLoggedIn, saveSession } from '../auth';

/** Pendaftaran akun pasien baru */
export default function Register() {
  const [form, setForm] = useState({ nama_lengkap: '', email: '', no_hp: '', alamat: '', password: '', konfirmasi: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');

  if (isLoggedIn()) return <Navigate to={homeFor(getUser().role)} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.konfirmasi) { setError('Konfirmasi password tidak sama.'); return; }
    setLoading(true);
    try {
      const { konfirmasi, ...payload } = form; // eslint-disable-line no-unused-vars
      const res = await api.post('/register', payload);
      saveSession(res.data.user, res.data.token);
      navigate(next || '/akun');
    } catch (err) {
      setError(errMsg(err, 'Pendaftaran gagal'));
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
          <div className="lh-1"><div className="font-serif fs-5 fw-bold">Aesthetic</div><small style={{ letterSpacing: 2, textTransform: 'uppercase', opacity: 0.85 }}>Beauty Clinic</small></div>
        </Link>
        <div>
          <h1 className="font-serif mb-3">Mulai perjalanan<br />kulit sehatmu.</h1>
          <p style={{ maxWidth: 420, opacity: 0.9 }}>Buat akun gratis untuk booking treatment, memilih dokter dan jam sendiri, serta memantau riwayat perawatan.</p>
          <div className="hero-feature"><span className="ico"><i className="bi bi-clock" /></span><span>Pilih jam kosong secara real-time</span></div>
          <div className="hero-feature"><span className="ico"><i className="bi bi-receipt" /></span><span>Riwayat &amp; struk perawatan tersimpan</span></div>
        </div>
        <small style={{ opacity: 0.75 }}>Data Anda aman dan hanya dipakai untuk keperluan klinik.</small>
      </section>

      <section className="login-form-side">
        <div className="login-card">
          <h2 className="font-serif fw-bold mb-1">Daftar Akun</h2>
          <p className="text-muted mb-4">{next ? 'Daftar atau masuk dulu untuk melanjutkan booking/pesanan. ' : 'Akun diperlukan untuk booking treatment dan memesan produk. '}Pernah booking sebelumnya? Gunakan <strong>No. HP yang sama</strong> agar riwayat Anda tersambung.</p>
          {error && <div className="alert alert-danger py-2 d-flex gap-2"><i className="bi bi-exclamation-circle-fill" /><div>{error}</div></div>}
          <form onSubmit={submit} className="row g-3">
            <div className="col-12"><label className="form-label">Nama Lengkap</label><input className="form-control" value={form.nama_lengkap} onChange={set('nama_lengkap')} required autoFocus /></div>
            <div className="col-12"><label className="form-label">Email</label><input type="email" className="form-control" value={form.email} onChange={set('email')} required /></div>
            <div className="col-12"><label className="form-label">No. HP / WhatsApp</label><input className="form-control" value={form.no_hp} onChange={set('no_hp')} placeholder="08xxxxxxxxxx" required /></div>
            <div className="col-12"><label className="form-label">Alamat <span className="text-muted fw-normal">(opsional)</span></label><input className="form-control" value={form.alamat} onChange={set('alamat')} /></div>
            <div className="col-md-6"><label className="form-label">Password</label><input type="password" minLength={6} className="form-control" value={form.password} onChange={set('password')} required /></div>
            <div className="col-md-6"><label className="form-label">Ulangi Password</label><input type="password" minLength={6} className="form-control" value={form.konfirmasi} onChange={set('konfirmasi')} required /></div>
            <div className="col-12">
              <button className="btn btn-clinic w-100 py-2 fw-semibold" disabled={loading}>{loading ? <><span className="spinner-border spinner-border-sm me-2" />Memproses...</> : 'Buat Akun'}</button>
            </div>
          </form>
          <div className="text-center mt-3 small">Sudah punya akun? <Link to={`/masuk${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="fw-semibold">Masuk</Link></div>
          <div className="text-center mt-2"><Link to="/" className="small text-muted"><i className="bi bi-arrow-left me-1" />Kembali ke website</Link></div>
        </div>
      </section>
    </div>
  );
}
