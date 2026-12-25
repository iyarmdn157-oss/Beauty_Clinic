import { Link } from 'react-router-dom';
import { Photo } from './Foto';
import WishButton from './WishButton';
import { productInfo, rupiah, stokInfo, treatmentInfo } from '../utils';

export function TreatmentCard({ t }) {
  const info = treatmentInfo(t);
  return (
    <div className="catalog-card">
      <Photo jenis="treatment" id={t.id_treatment} kategori={t.kategori} alt={t.nama_treatment} />
      <div className="body">
        <div><span className="chip st-rose">{t.kategori}</span></div>
        <Link to={`/treatment/${t.id_treatment}`} className="title">{t.nama_treatment}</Link>
        {t.jumlah_ulasan > 0 && <div className="small mb-1"><i className="bi bi-star-fill me-1" style={{ color: '#f5a623' }} />{Number(t.rating)} <span className="text-muted">({t.jumlah_ulasan} ulasan)</span></div>}
        <p className="excerpt mb-2">{info.deskripsi}</p>
        <div className="d-flex justify-content-between align-items-center small text-muted mb-3">
          <span><i className="bi bi-clock me-1" />{t.durasi_menit} menit</span>
          <span className="price">{rupiah(t.harga)}</span>
        </div>
        <div className="d-flex gap-2">
          <Link to={`/treatment/${t.id_treatment}`} className="btn btn-ghost flex-fill">Detail</Link>
          <Link to={`/booking?treatment=${t.id_treatment}`} className="btn btn-clinic flex-fill">Booking</Link>
        </div>
      </div>
    </div>
  );
}

export function ProductCard({ p }) {
  const info = productInfo(p);
  const stok = stokInfo(p.stok);
  return (
    <div className="catalog-card">
      <Photo jenis="produk" id={p.id_product} kategori={p.kategori || 'Lainnya'} alt={p.nama_produk} />
      <div className="body">
        <div className="d-flex justify-content-between align-items-center">
          <span className="chip st-gold">{p.kategori || 'Lainnya'}</span>
          <span className={`chip ${stok.cls}`}>{stok.text}</span>
        </div>
        <Link to={`/skincare/${p.id_product}`} className="title">{p.nama_produk}</Link>
        <p className="excerpt mb-2">{info.deskripsi}</p>
        <div className="d-flex justify-content-between align-items-center mb-3"><div className="price">{rupiah(p.harga)}</div><WishButton id={p.id_product} /></div>
        <div className="d-flex gap-2">
          <Link to={`/skincare/${p.id_product}`} className="btn btn-ghost flex-fill">Detail</Link>
          {p.stok > 0
            ? <Link to={`/pesan?produk=${p.id_product}`} className="btn btn-clinic flex-fill">Pesan</Link>
            : <button className="btn btn-clinic flex-fill" disabled>Habis</button>}
        </div>
      </div>
    </div>
  );
}

export const LoadingBlock = () => <div className="text-center py-5"><div className="spinner-border" style={{ color: 'var(--rose)' }} /></div>;
export const ErrorBlock = ({ message, onRetry }) => (
  <div className="card-clinic empty-state my-4"><i className="bi bi-wifi-off" /><p className="mt-2">{message}</p>{onRetry && <button className="btn btn-clinic" onClick={onRetry}>Coba Lagi</button>}</div>
);
