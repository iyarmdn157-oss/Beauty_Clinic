import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api';

/** Halaman tujuan tautan di email: membuat password baru */
export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [status, setStatus] = useState('cek'); // cek | valid | tidakvalid | selesai
  const [form, setForm] = useState({ password: '', konfirmasi: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let hidup = true;
    api.get('/pemulihan/cek-token', { params: { token } })
      .then((r) => hidup && setStatus(r.data.valid ? 'valid' : 'tidakvalid'))
      .catch(() => hidup && setStatus('tidakvalid'));
    return () => { hidup = false; };
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.konfirmasi) { setError('Konfirmasi password tidak sama.'); return; }
    setLoading(true);
    try {
      await api.post('/pemulihan/reset-password', { token, password: form.password });
      setStatus('selesai');
      setTimeout(() => navigate('/masuk'), 2500);
    } catch (err) {
      setError(errMsg(err, 'Gagal mengubah password'));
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
          <h1 className="font-serif mb-3">Buat password baru<br />untuk akun Anda.</h1>
          <p style={{ maxWidth: 420, opacity: 0.9 }}>Pilih password yang mudah Anda ingat tetapi sulit ditebak orang lain.</p>
          <div className="hero-feature"><span className="ico"><i className="bi bi-key" /></span><span>Minimal 6 karakter</span></div>
        </div>
        <small style={{ opacity: 0.75 }}>Data Anda aman dan hanya dipakai untuk keperluan klinik.</small>
      </section>

      <section className="login-form-side">
        <div className="login-card">
          <h2 className="font-serif fw-bold mb-1">Password Baru</h2>

          {status === 'cek' && <div className="text-center py-4"><span className="spinner-border spinner-border-sm me-2" />Memeriksa tautan...</div>}

          {status === 'tidakvalid' && (
            <>
              <div className="alert alert-warning d-flex gap-2 mt-3"><i className="bi bi-exclamation-triangle-fill" /><div>Tautan ini tidak valid atau sudah kedaluwarsa. Tautan hanya berlaku 30 menit dan sekali pakai.</div></div>
              <Link to="/lupa-password" className="btn btn-clinic w-100 py-2 fw-semibold">Minta Tautan Baru</Link>
            </>
          )}

          {status === 'selesai' && (
            <div className="alert alert-success d-flex gap-2 mt-3"><i className="bi bi-check-circle-fill" /><div>Password berhasil diubah. Mengarahkan ke halaman masuk...</div></div>
          )}

          {status === 'valid' && (
            <>
              <p className="text-muted mb-4">Masukkan password baru untuk akun Anda.</p>
              {error && <div className="alert alert-danger py-2 d-flex gap-2"><i className="bi bi-exclamation-circle-fill" /><div>{error}</div></div>}
              <form onSubmit={submit} className="row g-3">
                <div className="col-12"><label className="form-label">Password Baru</label><input type="password" minLength={6} className="form-control" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required autoFocus /></div>
                <div className="col-12"><label className="form-label">Ulangi Password Baru</label><input type="password" minLength={6} className="form-control" value={form.konfirmasi} onChange={(e) => setForm({ ...form, konfirmasi: e.target.value })} required /></div>
                <div className="col-12">
                  <button className="btn btn-clinic w-100 py-2 fw-semibold" disabled={loading}>{loading ? <><span className="spinner-border spinner-border-sm me-2" />Menyimpan...</> : 'Simpan Password Baru'}</button>
                </div>
              </form>
            </>
          )}

          <div className="text-center mt-3 small"><Link to="/masuk" className="fw-semibold">Kembali ke halaman masuk</Link></div>
        </div>
      </section>
    </div>
  );
}
