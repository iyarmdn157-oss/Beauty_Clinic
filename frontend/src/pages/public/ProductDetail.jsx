import { Link, useParams } from 'react-router-dom';
import { useFetch } from '../../hooks';
import { Photo } from '../../components/Foto';
import WishButton from '../../components/WishButton';
import { ErrorBlock, LoadingBlock, ProductCard } from '../../components/Cards';
import { productInfo, rupiah, stokInfo } from '../../utils';

export default function ProductDetail() {
  const { id } = useParams();
  const { data: p, loading, error, reload } = useFetch(`/public/products/${id}`);
  const all = useFetch('/public/products');

  if (loading) return <div className="pub-container py-5"><LoadingBlock /></div>;
  if (error) return <div className="pub-container py-4"><ErrorBlock message={error} onRetry={reload} /><Link to="/skincare" className="btn btn-soft">← Kembali ke daftar skincare</Link></div>;

  const info = productInfo(p);
  const stok = stokInfo(p.stok);
  const related = (all.data || []).filter((x) => x.id_product !== p.id_product && (x.kategori || 'Lainnya') === (p.kategori || 'Lainnya')).slice(0, 4);

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / <Link to="/skincare">Skincare</Link> / {p.nama_produk}</div>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <span className="chip st-gold">{p.kategori || 'Lainnya'}</span>
            <span className={`chip ${stok.cls}`}><i className="bi bi-box-seam" />{stok.text}</span>
          </div>
          <h1 className="font-serif mb-0">{p.nama_produk}</h1>
        </div>
      </div>

      <div className="pub-container py-4">
        <div className="row g-4">
          <div className="col-lg-8 d-flex flex-column gap-4">
            <div className="detail-photo-frame">
              <Photo jenis="produk" id={p.id_product} kategori={p.kategori || 'Lainnya'} alt={p.nama_produk} className="detail-art" />
            </div>

            <div className="row g-3">
              <div className="col-sm-4">
                <div className="detail-stat">
                  <span className="detail-stat-ico"><i className="bi bi-tag" /></span>
                  <div><small>Kategori</small><strong>{p.kategori || 'Lainnya'}</strong></div>
                </div>
              </div>
              <div className="col-sm-4">
                <div className="detail-stat">
                  <span className="detail-stat-ico"><i className="bi bi-box-seam" /></span>
                  <div><small>Ketersediaan</small><strong>{stok.text}</strong></div>
                </div>
              </div>
              <div className="col-sm-4">
                <div className="detail-stat">
                  <span className="detail-stat-ico"><i className="bi bi-truck" /></span>
                  <div><small>Pengambilan</small><strong>Ambil / Kirim</strong></div>
                </div>
              </div>
            </div>

            <div className="detail-section-card">
              <h4 className="detail-section-title"><i className="bi bi-journal-text" />Deskripsi Produk</h4>
              <p className="text-muted mb-0" style={{ lineHeight: 1.7 }}>{info.deskripsi}</p>
            </div>

            <div className="row g-3">
              <div className="col-md-6">
                <div className="detail-section-card h-100">
                  <h4 className="detail-section-title"><i className="bi bi-droplet" />Cara Pemakaian</h4>
                  <p className="text-muted small mb-0" style={{ lineHeight: 1.65 }}>{info.cara_pakai}</p>
                </div>
              </div>
              <div className="col-md-6">
                <div className="detail-section-card h-100">
                  <h4 className="detail-section-title"><i className="bi bi-capsule" />Komposisi Utama</h4>
                  {info.komposisi.length ? (
                    <div className="d-flex flex-wrap gap-2">{info.komposisi.map((k) => <span className="chip st-rose" key={k}>{k}</span>)}</div>
                  ) : <p className="text-muted small mb-0">Lihat daftar lengkap pada kemasan produk.</p>}
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="detail-price-card sticky-card">
              <div className="detail-price-body">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <div>
                    <div className="text-muted small text-uppercase" style={{ letterSpacing: '0.08em' }}>Harga Produk</div>
                    <div className="detail-price-value mt-1">{rupiah(p.harga)}</div>
                  </div>
                  <WishButton id={p.id_product} />
                </div>

                <div className="d-flex align-items-center gap-2 mt-2 mb-4">
                  <span className={`chip ${stok.cls}`}><i className="bi bi-box-seam" />{stok.text}</span>
                  <span className="chip st-gold">{p.kategori || 'Lainnya'}</span>
                </div>

                {p.stok > 0 ? (
                  <div className="d-grid gap-2">
                    <Link to={`/pesan?produk=${p.id_product}`} className="btn btn-clinic w-100 py-2 fw-semibold">
                      <i className="bi bi-bag-heart me-2" />Pesan Sekarang
                    </Link>
                    <Link to={`/booking?produk=${p.id_product}`} className="btn btn-soft w-100">
                      Tambahkan ke Booking Treatment
                    </Link>
                  </div>
                ) : (
                  <button className="btn btn-clinic w-100 py-2" disabled>Stok Habis</button>
                )}

                <ul className="detail-perks">
                  <li><i className="bi bi-shop" /><span>Ambil langsung di klinik (gratis)</span></li>
                  <li><i className="bi bi-truck" /><span>Atau kirim ke alamat dengan tarif ongkir tetap per wilayah</span></li>
                  <li><i className="bi bi-wallet2" /><span>Bisa bayar online (QRIS, VA, e-wallet), transfer, atau di kasir klinik</span></li>
                </ul>

                <div className="detail-pay-chips">
                  <span><i className="bi bi-phone" />Online</span>
                  <span><i className="bi bi-qr-code-scan" />QRIS</span>
                  <span><i className="bi bi-bank" />Transfer</span>
                  <span><i className="bi bi-shop" />Kasir</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <div className="mt-5">
            <h4 className="font-serif mb-3">Produk Sejenis</h4>
            <div className="row g-3">{related.map((r) => <div className="col-sm-6 col-lg-3" key={r.id_product}><ProductCard p={r} /></div>)}</div>
          </div>
        )}
      </div>
    </>
  );
}
