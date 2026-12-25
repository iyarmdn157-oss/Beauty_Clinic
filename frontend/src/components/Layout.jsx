import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clearSession, getUser, homeFor, isLoggedIn, roleLabel } from '../auth';
import { CLINIC } from '../config';
import { initials } from '../utils';
import StokMenipisBell from './StokMenipisBell';

// Menu sidebar per peran (menu terkait digabung memakai tab agar ringkas)
const MENUS = {
  admin: [
    { section: 'Utama', items: [
      { to: '/admin/dashboard', icon: 'bi-grid-1x2-fill', label: 'Dashboard', title: 'Dashboard', sub: 'Ringkasan aktivitas klinik' },
    ] },
    { section: 'Layanan & Stok', items: [
      { to: '/admin/treatments', icon: 'bi-stars', label: 'Treatment', title: 'Layanan Treatment', sub: 'Kelola paket perawatan wajah' },
      {
        to: '/admin/products', icon: 'bi-droplet-half', label: 'Produk & Stok',
        title: 'Produk & Stok', sub: 'Kelola produk skincare dan riwayat mutasi stok',
        tabs: [
          { to: '/admin/products', icon: 'bi-droplet-half', label: 'Produk Skincare' },
          { to: '/admin/riwayat-stok', icon: 'bi-box-seam', label: 'Riwayat Stok' },
        ],
      },
      { to: '/admin/promo', icon: 'bi-ticket-perforated', label: 'Promo & Voucher', title: 'Promo & Voucher', sub: 'Kelola kode voucher' },
    ] },
    { section: 'Operasional', items: [
      { to: '/admin/jadwal', icon: 'bi-calendar-week', label: 'Jadwal & Agenda', title: 'Jadwal & Agenda', sub: 'Agenda harian dan jadwal praktik dokter' },
      {
        to: '/admin/users', icon: 'bi-people-fill', label: 'Pengguna & Kulit',
        title: 'Pengguna & Profil Kulit', sub: 'Kelola pasien, dokter, kasir, dan catatan kulit pasien',
        tabs: [
          { to: '/admin/users', icon: 'bi-people-fill', label: 'Data Pengguna' },
          { to: '/admin/profil-kulit', icon: 'bi-clipboard2-heart', label: 'Profil Kulit & Alergi' },
        ],
      },
      {
        to: '/admin/kunjungan', icon: 'bi-bell', label: 'Kunjungan & Kontrol',
        title: 'Kunjungan & Kontrol', sub: 'Jadwal pasien, pengingat H-1, dan jadwal kontrol ulang',
        tabs: [
          { to: '/admin/kunjungan', icon: 'bi-bell', label: 'Kunjungan & Pengingat' },
          { to: '/admin/kontrol', icon: 'bi-calendar2-check', label: 'Jadwal Kontrol' },
        ],
      },
      {
        to: '/admin/kasir', icon: 'bi-cash-stack', label: 'Kasir & Rekap',
        title: 'Kasir & Rekap', sub: 'Terima pembayaran dan rekap kas harian',
        tabs: [
          { to: '/admin/kasir', icon: 'bi-cash-stack', label: 'Pembayaran Kasir' },
          { to: '/admin/rekap-kas', icon: 'bi-journal-check', label: 'Rekap Kas Harian' },
        ],
      },
      { to: '/admin/transactions', icon: 'bi-receipt-cutoff', label: 'Transaksi', title: 'Transaksi & Invoice', sub: 'Catat kunjungan, penjualan, dan cetak struk' },
    ] },
    { section: 'Laporan & Website', items: [
      {
        to: '/admin/analitik', icon: 'bi-bar-chart-line', label: 'Analitik & Target',
        title: 'Analitik & Target', sub: 'Statistik klinik dan capaian target omzet bulanan',
        tabs: [
          { to: '/admin/analitik', icon: 'bi-bar-chart-line', label: 'Analitik' },
          { to: '/admin/target', icon: 'bi-bullseye', label: 'Target Omzet' },
        ],
      },
      {
        to: '/admin/report', icon: 'bi-file-earmark-bar-graph-fill', label: 'Laporan & Log',
        title: 'Laporan & Log Aktivitas', sub: 'Rekapitulasi transaksi dan riwayat aktivitas admin',
        tabs: [
          { to: '/admin/report', icon: 'bi-file-earmark-bar-graph-fill', label: 'Laporan Transaksi' },
          { to: '/admin/log', icon: 'bi-clock-history', label: 'Log Aktivitas' },
        ],
      },
      {
        to: '/admin/foto', icon: 'bi-images', label: 'Konten Website',
        title: 'Konten Website', sub: 'Kelola foto klinik, galeri, dokter, dan FAQ publik',
        tabs: [
          { to: '/admin/foto', icon: 'bi-images', label: 'Foto Klinik' },
          { to: '/admin/faq', icon: 'bi-question-circle', label: 'FAQ Klinik' },
        ],
      },
    ] },
  ],
  kasir: [
    { section: 'Resepsionis', items: [
      {
        to: '/kasir/kunjungan', icon: 'bi-person-check', label: 'Kunjungan & Kontrol',
        title: 'Kunjungan & Kontrol', sub: 'Jadwal pasien, pengingat H-1, dan jadwal kontrol ulang',
        tabs: [
          { to: '/kasir/kunjungan', icon: 'bi-person-check', label: 'Kunjungan & Pengingat' },
          { to: '/kasir/kontrol', icon: 'bi-calendar2-check', label: 'Jadwal Kontrol' },
        ],
      },
      {
        to: '/kasir/pembayaran', icon: 'bi-cash-stack', label: 'Kasir & Rekap',
        title: 'Kasir & Rekap', sub: 'Terima pembayaran dan rekap kas harian',
        tabs: [
          { to: '/kasir/pembayaran', icon: 'bi-cash-stack', label: 'Pembayaran' },
          { to: '/kasir/rekap', icon: 'bi-journal-check', label: 'Rekap Kas Harian' },
        ],
      },
    ] },
  ],
  dokter: [
    { section: 'Utama', items: [
      { to: '/dokter/dashboard', icon: 'bi-grid-1x2-fill', label: 'Dashboard', title: 'Dashboard Dokter', sub: 'Pasien dan jadwal Anda hari ini' },
    ] },
    { section: 'Praktik', items: [
      { to: '/dokter/janji', icon: 'bi-calendar2-check', label: 'Janji Temu', title: 'Janji Temu', sub: 'Daftar pasien yang sudah booking' },
      {
        to: '/dokter/pasien', icon: 'bi-person-lines-fill', label: 'Pasien & Kulit',
        title: 'Pasien & Profil Kulit', sub: 'Riwayat perawatan, jenis kulit, dan alergi pasien',
        tabs: [
          { to: '/dokter/pasien', icon: 'bi-person-lines-fill', label: 'Pasien Saya' },
          { to: '/dokter/profil-kulit', icon: 'bi-clipboard2-heart', label: 'Profil Kulit & Alergi' },
        ],
      },
      {
        to: '/dokter/jadwal', icon: 'bi-clock-history', label: 'Jadwal & Profil',
        title: 'Jadwal & Profil Saya', sub: 'Atur jam praktik, hari libur, dan biodata dokter',
        tabs: [
          { to: '/dokter/jadwal', icon: 'bi-clock-history', label: 'Jadwal Praktik' },
          { to: '/dokter/profil', icon: 'bi-person-badge', label: 'Profil Saya' },
        ],
      },
    ] },
  ],
};

/** Layout Sidebar + Topbar untuk panel Admin dan Dokter. role = peran yang boleh masuk. */
export default function Layout({ role }) {
  const user = getUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar') === 'collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  if (!isLoggedIn()) return <Navigate to="/masuk" replace />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;

  const menu = MENUS[role];
  const allItems = menu.flatMap((m) => m.items);
  const isItemActive = (item) => (item.tabs ? item.tabs.map((t) => t.to) : [item.to]).some((p) => pathname.startsWith(p));
  const current = allItems.find(isItemActive) || allItems[0];
  const toggle = () => {
    if (window.innerWidth >= 992) {
      setCollapsed((c) => { localStorage.setItem('sidebar', c ? 'open' : 'collapsed'); return !c; });
    } else {
      setMobileOpen((o) => !o);
    }
  };
  const logout = () => { clearSession(); navigate('/masuk'); };
  const today = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className={`app-shell ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <aside className="sidebar no-print">
        <div className="sidebar-brand">
          <div className="brand-logo"><i className="bi bi-stars" /></div>
          <div className="brand-text"><strong>Aesthetic</strong><small>{role === 'admin' ? 'Admin Panel' : `Panel ${roleLabel(role)}`}</small></div>
        </div>
        <nav className="sidebar-nav">
          {menu.map((group) => (
            <div key={group.section}>
              <div className="nav-section">{group.section}</div>
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} className={() => `side-link ${isItemActive(item) ? 'active' : ''}`} title={item.label}>
                  <i className={`bi ${item.icon}`} /><span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
          <div className="nav-section">Lainnya</div>
          <NavLink to="/" className="side-link" title="Lihat Website"><i className="bi bi-box-arrow-up-right" /><span>Lihat Website</span></NavLink>
        </nav>
        <div className="sidebar-foot">© {new Date().getFullYear()} {CLINIC.tagline}</div>
      </aside>
      {mobileOpen && <div className="sidebar-backdrop no-print" onClick={() => setMobileOpen(false)} />}

      <div className="app-main">
        <header className="topbar no-print">
          <div className="d-flex align-items-center gap-3">
            <button className="toggle-btn" onClick={toggle} aria-label="Buka/tutup menu"><i className="bi bi-list" /></button>
            <div className="d-none d-sm-block lh-sm">
              <div className="fw-semibold">{current.title}</div>
              <small className="text-muted">{current.sub}</small>
            </div>
          </div>
          <div className="d-flex align-items-center gap-3">
            <small className="text-muted d-none d-md-inline"><i className="bi bi-calendar3 me-1" />{today}</small>
            {role === 'admin' && <StokMenipisBell />}
            <div className="user-chip">
              <span className={`avatar ${role === 'dokter' ? 'doctor' : ''}`} style={{ width: 32, height: 32 }}>{initials(user?.nama_lengkap)}</span>
              <div className="lh-1 d-none d-sm-block">
                <div className="fw-semibold small">{user?.nama_lengkap}</div>
                <small className="text-muted">{roleLabel(user?.role)}</small>
              </div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={logout} title="Keluar"><i className="bi bi-box-arrow-right me-1" /><span className="d-none d-md-inline">Keluar</span></button>
          </div>
        </header>
        <main className="page-body">
          {current.tabs && (
            <div className="nav-tabs-clinic flex-wrap mb-3 no-print">
              {current.tabs.map((tab) => (
                <button
                  key={tab.to}
                  type="button"
                  className={pathname.startsWith(tab.to) ? 'active' : ''}
                  onClick={() => navigate(tab.to)}
                >
                  <i className={`bi ${tab.icon} me-1`} />{tab.label}
                </button>
              ))}
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
