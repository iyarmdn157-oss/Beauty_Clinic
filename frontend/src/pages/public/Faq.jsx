import { Link } from 'react-router-dom';
import { CLINIC } from '../../config';
import { useFetch } from '../../hooks';
import { ErrorBlock, LoadingBlock } from '../../components/Cards';
import FaqAccordion from '../../components/FaqAccordion';

export default function Faq() {
  const { data, loading, error, reload } = useFetch('/public/faq');

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / FAQ</div>
          <h1 className="font-serif">Pertanyaan Umum</h1>
          <p className="mb-0 text-muted">Jawaban singkat seputar layanan, booking, pembayaran, dan produk skincare.</p>
        </div>
      </div>

      <section className="section">
        <div className="pub-container">
          <div className="row g-4 align-items-start">
            <div className="col-lg-8">
              {loading && <LoadingBlock />}
              {error && <ErrorBlock message={error} onRetry={reload} />}
              {!loading && !error && (!data || data.length === 0) && (
                <div className="card-clinic card-body-pad text-center text-muted py-4">
                  Belum ada FAQ yang ditambahkan.
                </div>
              )}
              {!loading && !error && data && data.length > 0 && <FaqAccordion items={data} />}
            </div>
            <div className="col-lg-4">
              <div className="faq-side-note">
                <h6 className="mb-1">Masih ada pertanyaan?</h6>
                <p className="small text-muted mb-3">Tim admin kami siap membantu seputar jadwal treatment dan produk skincare.</p>
                <div className="small text-muted mb-3">
                  {CLINIC.jamOperasional.map((j) => (
                    <div key={j.hari} className="d-flex justify-content-between py-1 border-top">
                      <span>{j.hari}</span>
                      <strong className="text-dark">{j.jam}</strong>
                    </div>
                  ))}
                </div>
                <a href={`https://wa.me/${CLINIC.whatsapp}`} target="_blank" rel="noreferrer" className="btn btn-clinic w-100 btn-sm py-2">
                  <i className="bi bi-whatsapp me-2" />Hubungi via WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
