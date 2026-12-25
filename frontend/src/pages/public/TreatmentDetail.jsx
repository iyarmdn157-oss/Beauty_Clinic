import { Link, useParams } from 'react-router-dom';
import { useFetch } from '../../hooks';
import Bintang from '../../components/Bintang';
import { DokterFoto, Photo } from '../../components/Foto';
import { ErrorBlock, LoadingBlock, TreatmentCard } from '../../components/Cards';
import { initials, rupiah, treatmentInfo } from '../../utils';

export default function TreatmentDetail() {
  const { id } = useParams();
  const { data: t, loading, error, reload } = useFetch(`/public/treatments/${id}`);
  const all = useFetch('/public/treatments');
  const doctors = useFetch('/public/doctors');
  const ulasan = useFetch(`/public/treatments/${id}/ulasan`);

  if (loading) return <div className="pub-container py-5"><LoadingBlock /></div>;
  if (error) return <div className="pub-container py-4"><ErrorBlock message={error} onRetry={reload} /><Link to="/treatment" className="btn btn-soft">← Kembali ke daftar treatment</Link></div>;

  const info = treatmentInfo(t);
  const related = (all.data || []).filter((x) => x.kategori === t.kategori && x.id_treatment !== t.id_treatment).slice(0, 3);

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / <Link to="/treatment">Treatment</Link> / {t.nama_treatment}</div>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <span className="chip st-rose">{t.kategori}</span>
            {ulasan.data?.jumlah > 0 && (
              <span className="chip st-gold">
                <i className="bi bi-star-fill" />{ulasan.data.rata} ({ulasan.data.jumlah} ulasan)
              </span>
            )}
          </div>
          <h1 className="font-serif mb-0">{t.nama_treatment}</h1>
        </div>
      </div>

      <div className="pub-container py-4">
        <div className="row g-4">
          <div className="col-lg-8 d-flex flex-column gap-4">
            <div className="detail-photo-frame">
              <Photo jenis="treatment" id={t.id_treatment} kategori={t.kategori} alt={t.nama_treatment} className="detail-art" />
            </div>

            <div className="row g-3">
              <div className="col-sm-4">
                <div className="detail-stat">
                  <span className="detail-stat-ico"><i className="bi bi-clock" /></span>
                  <div><small>Durasi</small><strong>{t.durasi_menit} menit</strong></div>
                </div>
              </div>
              <div className="col-sm-4">
                <div className="detail-stat">
                  <span className="detail-stat-ico"><i className="bi bi-stars" /></span>
                  <div><small>Kategori</small><strong>{t.kategori}</strong></div>
                </div>
              </div>
              <div className="col-sm-4">
                <div className="detail-stat">
                  <span className="detail-stat-ico"><i className="bi bi-credit-card-2-front" /></span>
                  <div><small>Pembayaran</small><strong>Online / Di klinik</strong></div>
                </div>
              </div>
            </div>

            <div className="detail-section-card">
              <h4 className="detail-section-title"><i className="bi bi-journal-text" />Tentang Treatment</h4>
              <p className="text-muted mb-4" style={{ lineHeight: 1.7 }}>{info.deskripsi}</p>

              <h6 className="fw-semibold mb-3">Manfaat Utama</h6>
              <ul className="check-list mb-0">
                {info.manfaat.map((m) => <li key={m}><i className="bi bi-check-circle-fill" /><span>{m}</span></li>)}
              </ul>
            </div>

            {doctors.data && doctors.data.length > 0 && (
              <div className="detail-section-card">
                <h4 className="detail-section-title"><i className="bi bi-person-badge" />Ditangani Oleh</h4>
                <div className="row g-3">
                  {doctors.data.map((d) => (
                    <div className="col-md-6" key={d.id_user}>
                      <Link to={`/dokter-kami/${d.id_user}`} className="detail-doc-card">
                        <DokterFoto d={d} />
                        <div className="min-w-0">
                          <div className="fw-semibold lh-sm">{d.nama_lengkap}</div>
                          <small className="text-muted">{d.spesialisasi || 'Dokter'}</small>
                        </div>
                        <i className="bi bi-chevron-right ms-auto text-muted small" />
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="detail-section-card">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h4 className="detail-section-title mb-0"><i className="bi bi-chat-heart" />Ulasan Pasien</h4>
                {ulasan.data?.jumlah > 0 && (
                  <div className="d-flex align-items-center gap-2">
                    <Bintang nilai={ulasan.data.rata} />
                    <strong>{ulasan.data.rata}</strong>
                    <span className="text-muted small">({ulasan.data.jumlah} ulasan)</span>
                  </div>
                )}
              </div>
              {ulasan.data?.jumlah > 0 ? (
                <div className="d-grid gap-3">
                  {ulasan.data.ulasan.map((u, i) => (
                    <div className="detail-review-card" key={i}>
                      <div className="detail-review-head">
                        <div className="d-flex align-items-center gap-2">
                          <span className="detail-review-avatar">{initials(u.nama)}</span>
                          <strong>{u.nama}</strong>
                        </div>
                        <Bintang nilai={u.bintang} />
                      </div>
                      {u.komentar && <div className="small text-muted mt-2" style={{ lineHeight: 1.6 }}>{u.komentar}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted mb-0">Belum ada ulasan untuk treatment ini.</p>
              )}
            </div>
          </div>

          <div className="col-lg-4">
            <div className="detail-price-card sticky-card">
              <div className="detail-price-body">
                <div className="text-muted small text-uppercase" style={{ letterSpacing: '0.08em' }}>Harga Perawatan</div>
                <div className="detail-price-value mt-1 mb-2">{rupiah(t.harga)}</div>
                <div className="d-flex align-items-center gap-2 text-muted small mb-4">
                  <span className="chip st-rose"><i className="bi bi-clock" />{t.durasi_menit} menit</span>
                  <span className="chip st-gold">{t.kategori}</span>
                </div>

                <Link to={`/booking?treatment=${t.id_treatment}`} className="btn btn-clinic w-100 py-2 fw-semibold">
                  <i className="bi bi-calendar-check me-2" />Booking Treatment Ini
                </Link>

                <ul className="detail-perks">
                  <li><i className="bi bi-check2-circle" /><span>Pilih sendiri dokter &amp; jam yang tersedia</span></li>
                  <li><i className="bi bi-shield-check" /><span>Jam yang sudah dibooking terkunci otomatis</span></li>
                  <li><i className="bi bi-wallet2" /><span>Bisa bayar online (QRIS, VA, e-wallet), transfer, atau langsung di kasir klinik</span></li>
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
            <h4 className="font-serif mb-3">Treatment Serupa</h4>
            <div className="row g-3">{related.map((r) => <div className="col-sm-6 col-lg-4" key={r.id_treatment}><TreatmentCard t={r} /></div>)}</div>
          </div>
        )}
      </div>
    </>
  );
}
