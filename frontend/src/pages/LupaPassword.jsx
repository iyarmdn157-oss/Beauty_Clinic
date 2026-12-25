import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';

/** Minta tautan untuk membuat password baru lewat email */
export default function LupaPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [terkirim, setTerkirim] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/pemulihan/lupa-password', { email });
      setTerkirim(res.data.message);
    } catch (err) {
      setError(errMsg(err, 'Permintaan gagal, coba lagi'));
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
          <h1 className="font-serif mb-3">Lupa password?<br />Tenang, bisa dipulihkan.</h1>
          <p style={{ maxWidth: 420, opacity: 0.9 }}>Masukkan email akun Anda. Kami kirimkan tautan aman untuk membuat password baru.</p>
          <div className="hero-feature"><span className="ico"><i className="bi bi-envelope-check" /></span><span>Tautan dikirim ke email Anda</span></div>
          <div className="hero-feature"><span className="ico"><i className="bi bi-shield-lock" /></span><span>Berlaku 30 menit dan hanya sekali pakai</span></div>
        </div>
        <small style={{ opacity: 0.75 }}>Data Anda aman dan hanya dipakai untuk keperluan klinik.</small>
      </section>

      <section className="login-form-side">
        <div className="login-card">
          <h2 className="font-serif fw-bold mb-1">Lupa Password</h2>
          {terkirim ? (
            <>
              <div className="alert alert-success d-flex gap-2 mt-3"><i className="bi bi-check-circle-fill" /><div>{terkirim}</div></div>
              <p className="small text-muted">Belum menerima email? Tunggu beberapa menit dan cek folder spam. Anda juga bisa mengirim ulang dengan menekan tombol di bawah.</p>
              <button className="btn btn-soft w-100 mb-2" onClick={() => setTerkirim('')}>Kirim ulang / ganti email</button>
            </>
          ) : (
            <>
              <p className="text-muted mb-4">Masukkan email yang Anda pakai saat mendaftar.</p>
              {error && <div className="alert alert-danger py-2 d-flex gap-2"><i className="bi bi-exclamation-circle-fill" /><div>{error}</div></div>}
              <form onSubmit={submit} className="row g-3">
                <div className="col-12"><label className="form-label">Email</label><input type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></div>
                <div className="col-12">
                  <button className="btn btn-clinic w-100 py-2 fw-semibold" disabled={loading}>{loading ? <><span className="spinner-border spinner-border-sm me-2" />Mengirim...</> : 'Kirim Tautan Reset'}</button>
                </div>
              </form>
            </>
          )}
          <div className="text-center mt-3 small">Ingat password Anda? <Link to="/masuk" className="fw-semibold">Masuk</Link></div>
          <div className="text-center mt-2"><Link to="/" className="small text-muted"><i className="bi bi-arrow-left me-1" />Kembali ke website</Link></div>
        </div>
      </section>
    </div>
  );
}
