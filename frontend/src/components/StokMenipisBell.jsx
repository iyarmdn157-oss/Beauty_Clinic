import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';

/** Lonceng peringatan stok produk skincare menipis khusus admin (diperbarui tiap 2 menit) */
export default function StokMenipisBell() {
  const [data, setData] = useState({ jumlah: 0, batas: 5, items: [] });
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  const muat = useCallback(() => {
    api.get('/admin/stok-menipis')
      .then((r) => { setData(r.data); setError(''); })
      .catch((err) => setError(errMsg(err, 'Gagal memuat data stok menipis.')));
  }, []);

  useEffect(() => {
    muat();
    const t = setInterval(muat, 120000);
    return () => clearInterval(t);
  }, [muat]);

  useEffect(() => {
    const tutup = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', tutup);
    return () => document.removeEventListener('mousedown', tutup);
  }, []);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) muat();
  };

  return (
    <div className="position-relative" ref={box}>
      <button
        className="btn btn-ghost btn-sm position-relative"
        onClick={toggle}
        title="Peringatan stok menipis"
        aria-label="Peringatan stok menipis"
      >
        <i className="bi bi-bell" />
        {data.jumlah > 0 && (
          <span
            className="position-absolute badge rounded-pill bg-danger"
            style={{ top: -2, right: -2, fontSize: '0.6rem' }}
          >
            {data.jumlah}
          </span>
        )}
      </button>
      {open && (
        <div
          className="card-clinic"
          style={{ position: 'absolute', right: 0, top: '110%', width: 320, maxHeight: 380, overflowY: 'auto', zIndex: 1050 }}
        >
          <div className="card-head">
            <h6 className="mb-0">Stok Menipis</h6>
            {!error && (
              <span className={`chip ${data.jumlah > 0 ? 'st-danger' : 'st-success'}`}>
                {data.jumlah} produk
              </span>
            )}
          </div>
          {error ? (
            <div className="p-3 small text-danger">{error}</div>
          ) : data.items.length === 0 ? (
            <div className="p-3 small text-muted">Semua stok produk masih aman (&gt; {data.batas}).</div>
          ) : (
            data.items.map((p) => (
              <div key={p.id_product} className="d-flex justify-content-between align-items-center gap-2 p-3 border-top">
                <div className="lh-sm">
                  <div className="fw-semibold small">{p.nama_produk}</div>
                  <div className="text-muted" style={{ fontSize: '0.72rem' }}>{p.kategori}</div>
                </div>
                <span className={`chip ${Number(p.stok) <= 0 ? 'st-danger' : 'st-warning'}`}>
                  {Number(p.stok) <= 0 ? 'Habis' : `Sisa ${p.stok}`}
                </span>
              </div>
            ))
          )}
          <div className="p-2 border-top text-center">
            <Link to="/admin/products" onClick={() => setOpen(false)} className="btn btn-soft btn-sm w-100">
              Kelola Produk Skincare
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
