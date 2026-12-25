import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clearSession, getUser, homeFor, roleLabel } from '../auth';
import { CLINIC } from '../config';
import ChatWidget from './ChatWidget';
import NotifBell from './NotifBell';
import { resetWishlist } from '../wishlist';

/** Layout website pasien: navbar atas + footer */
export default function PublicLayout() {
  const user = getUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [, force] = useState(0);

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);

  const logout = () => { clearSession(); resetWishlist(); force((n) => n + 1); navigate('/'); };
  const link = ({ isActive }) => (isActive ? 'active' : '');

  return (
    <div className="no-print-root">
      <nav className="pub-nav no-print">
        <div className="pub-inner">
          <Link to="/" className="pub-brand">
            <div className="brand-logo"><i className="bi bi-stars" /></div>
            <div className="brand-text"><strong>Aesthetic</strong><small>Beauty Clinic</small></div>
          </Link>

          <div className={`pub-links ${open ? 'open' : ''}`}>
            <NavLink to="/" end className={link}>Beranda</NavLink>
            <NavLink to="/treatment" className={link}>Treatment</NavLink>
            <NavLink to="/skincare" className={link}>Skincare</NavLink>
            <NavLink to="/tentang" className={link}>Tentang Kami</NavLink>
            <NavLink to="/lacak" className={link}>Lacak Pesanan</NavLink>
            <NavLink to="/faq" className={link}>FAQ</NavLink>
          </div>

          <div className="pub-actions">
            {!user && (
              <>
                <Link to="/masuk" className="btn btn-ghost hide-sm">Masuk</Link>
                <Link to="/booking" className="btn btn-clinic"><i className="bi bi-calendar-check me-1" />Booking</Link>
              </>
            )}
            {user?.role === 'pasien' && (
              <>
                <Link to="/booking" className="btn btn-clinic"><i className="bi bi-calendar-check me-1" /><span className="hide-sm">Booking</span></Link>
                <NotifBell />
                <Link to="/akun" className="btn btn-ghost"><i className="bi bi-person-circle me-1" /><span className="hide-sm">{user.nama_lengkap.split(' ')[0]}</span></Link>
                <button className="btn btn-ghost" onClick={logout} title="Keluar"><i className="bi bi-box-arrow-right" /></button>
              </>
            )}
            {user && user.role !== 'pasien' && (
              <>
                <Link to={homeFor(user.role)} className="btn btn-clinic"><i className="bi bi-speedometer2 me-1" />Panel {roleLabel(user.role)}</Link>
                <button className="btn btn-ghost" onClick={logout} title="Keluar"><i className="bi bi-box-arrow-right" /></button>
              </>
            )}
            <button className="btn btn-ghost pub-burger" onClick={() => setOpen(!open)} aria-label="Menu"><i className={`bi ${open ? 'bi-x-lg' : 'bi-list'}`} /></button>
          </div>
        </div>
      </nav>

      <main><Outlet /></main>

      <ChatWidget />
      <a className="wa-float no-print" href={`https://wa.me/${CLINIC.whatsapp}`} target="_blank" rel="noreferrer" title="Chat WhatsApp"><i className="bi bi-whatsapp" /></a>

      <footer className="pub-footer no-print">
        <div className="pub-container">
          <div className="row g-4">
            <div className="col-lg-5">
              <div className="d-flex align-items-center gap-2 mb-3">
                <div className="brand-logo"><i className="bi bi-stars" /></div>
                <div><div className="font-serif fs-5 text-white fw-bold lh-1">Aesthetic</div><small style={{ letterSpacing: 2, color: 'var(--rose-light)' }}>BEAUTY CLINIC</small></div>
              </div>
              <p style={{ maxWidth: 380 }}>{CLINIC.deskripsi}</p>
            </div>
            <div className="col-6 col-lg-2">
              <h6>Menu</h6>
              <Link to="/treatment">Treatment</Link><Link to="/skincare">Skincare</Link><Link to="/tentang">Tentang Kami</Link><Link to="/booking">Booking Online</Link><Link to="/lacak">Lacak Pesanan</Link><Link to="/faq">FAQ</Link>
            </div>
            <div className="col-6 col-lg-2">
              <h6>Jam Buka</h6>
              {CLINIC.jamOperasional.map((j) => <div key={j.hari} className="small mb-2"><strong className="text-white d-block">{j.hari}</strong>{j.jam}</div>)}
            </div>
            <div className="col-lg-3">
              <h6>Kontak</h6>
              <div className="small mb-2"><i className="bi bi-geo-alt me-2" />{CLINIC.alamat}</div>
              <div className="small mb-2"><i className="bi bi-telephone me-2" />{CLINIC.telp}</div>
              <div className="small mb-2"><i className="bi bi-envelope me-2" />{CLINIC.email}</div>
              <div className="small"><i className="bi bi-instagram me-2" />{CLINIC.instagram}</div>
            </div>
          </div>
          <div className="copy d-flex justify-content-between flex-wrap gap-2">
            <span>© {new Date().getFullYear()} {CLINIC.nama}. Seluruh hak cipta dilindungi.</span>
            <Link to="/masuk" style={{ display: 'inline' }}>Login Staf</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
