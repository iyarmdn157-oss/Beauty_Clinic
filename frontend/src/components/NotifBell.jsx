import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

/** Lonceng notifikasi untuk pasien (diperbarui tiap 60 detik) */
export default function NotifBell() {
  const [data, setData] = useState({ belum_dibaca: 0, items: [] });
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  const muat = useCallback(() => api.get('/patient/notifikasi').then((r) => setData(r.data)).catch(() => {}), []);
  useEffect(() => { muat(); const t = setInterval(muat, 60000); return () => clearInterval(t); }, [muat]);
  useEffect(() => {
    const tutup = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', tutup);
    return () => document.removeEventListener('mousedown', tutup);
  }, []);

  const buka = async () => {
    const next = !open;
    setOpen(next);
    if (next && data.belum_dibaca > 0) {
      await api.put('/patient/notifikasi/baca').catch(() => {});
      setData((d) => ({ ...d, belum_dibaca: 0 })); // titik merah hilang, item tetap tampil sebagai "baru" sampai ditutup
    }
  };

  return (
    <div className="position-relative" ref={box}>
      <button className="btn btn-ghost position-relative" onClick={buka} title="Notifikasi" aria-label="Notifikasi">
        <i className="bi bi-bell" />
        {data.belum_dibaca > 0 && <span className="position-absolute badge rounded-pill bg-danger" style={{ top: 2, right: 2, fontSize: '0.6rem' }}>{data.belum_dibaca}</span>}
      </button>
      {open && (
        <div className="card-clinic" style={{ position: 'absolute', right: 0, top: '110%', width: 320, maxHeight: 380, overflowY: 'auto', zIndex: 1050 }}>
          <div className="card-head"><h6>Notifikasi</h6></div>
          {data.items.length === 0 && <div className="p-3 small text-muted">Belum ada notifikasi.</div>}
          {data.items.map((n) => (
            <Link key={n.id_notif} to={n.tautan || '/akun'} onClick={() => setOpen(false)} className="d-block p-3 border-top text-decoration-none" style={{ background: n.dibaca ? '' : 'var(--blush-soft)', color: 'inherit' }}>
              <div className="fw-semibold small">{n.judul}</div>
              <div className="small text-muted">{n.isi}</div>
              <div className="text-muted" style={{ fontSize: '0.68rem' }}>{String(n.dibuat_pada).slice(0, 16).replace('T', ' ')}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
