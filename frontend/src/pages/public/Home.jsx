import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../../hooks';
import { CLINIC } from '../../config';
import { ErrorBlock, LoadingBlock, ProductCard, TreatmentCard } from '../../components/Cards';
import { DokterFoto, fotoUrl, useFoto } from '../../components/Foto';
import FaqAccordion from '../../components/FaqAccordion';
import { formatDate, rupiah } from '../../utils';

function PromoTicket({ v }) {
  const [copied, setCopied] = useState(false);

  const salin = async () => {
    try {
      await navigator.clipboard.writeText(v.kode);
    } catch {
      const el = document.createElement('textarea');
      el.value = v.kode;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      el.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const nominalLabel = v.tipe === 'persen' ? `${Number(v.nilai)}%` : rupiah(v.nilai);

  return (
    <div className="promo-ticket">
      <div className="promo-ticket-left">
        <span className="promo-badge"><i className="bi bi-stars" />Voucher</span>
        <div className="promo-amount">{nominalLabel}</div>
        <div className="promo-sub">{v.tipe === 'persen' ? 'Diskon spesial' : 'Potongan langsung'}</div>
      </div>
      <div className="promo-ticket-right">
        <div>
          <h5 className="promo-ticket-title">{v.judul}</h5>
        </div>
        <div className="promo-meta">
          {Number(v.min_belanja) > 0 && (
            <span><i className="bi bi-bag-check" />Minimal belanja <strong>{rupiah(v.min_belanja)}</strong></span>
          )}
          {v.tipe === 'persen' && Number(v.maks_potongan) > 0 && (
            <span><i className="bi bi-tag" />Maksimal potongan <strong>{rupiah(v.maks_potongan)}</strong></span>
          )}
          {v.berlaku_sampai && (
            <span><i className="bi bi-calendar3" />Berlaku hingga <strong>{formatDate(v.berlaku_sampai)}</strong></span>
          )}
        </div>
        <div className="promo-actions">
          <button
            type="button"
            className={`promo-code-btn ${copied ? 'copied' : ''}`}
            onClick={salin}
            title="Klik untuk menyalin kode voucher"
          >
            <span>{copied ? 'TERSALIN!' : v.kode}</span>
            <i className={`bi ${copied ? 'bi-check2' : 'bi-copy'}`} />
          </button>
          <Link to="/booking" className="btn btn-clinic btn-sm px-3">
            Pakai Sekarang <i className="bi bi-arrow-right ms-1" />
          </Link>
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  { icon: 'bi-search', t: 'Pilih Treatment', d: 'Jelajahi layanan dan baca detail manfaatnya.' },
  { icon: 'bi-calendar-date', t: 'Pilih Tanggal & Jam', d: 'Lihat dokter dan jam kosong secara langsung.' },
  { icon: 'bi-check2-circle', t: 'Konfirmasi Booking', d: 'Jam yang Anda pilih langsung dikunci untuk Anda.' },
  { icon: 'bi-emoji-smile', t: 'Datang & Dirawat', d: 'Cukup datang sesuai jadwal, bayar di klinik.' },
];

export default function Home() {
  const tr = useFetch('/public/treatments');
  const pr = useFetch('/public/products');
  const dk = useFetch('/public/doctors');
  const promo = useFetch('/public/promo');
  const faq = useFetch('/public/faq');
  const foto = useFoto();

  return (
    <>
      <section className="pub-hero">
        <div className="pub-container">
          <div className="row align-items-center g-4">
            <div className="col-lg-6">
              <span className="eyebrow">{CLINIC.tagline}</span>
              <h1 className="font-serif mt-2 mb-3">Rawat kulitmu dengan <em>sentuhan ahli</em></h1>
              <p className="text-muted fs-6 mb-4" style={{ maxWidth: 520 }}>{CLINIC.deskripsi}</p>
              <div className="d-flex gap-2 flex-wrap">
                <Link to="/booking" className="btn btn-clinic btn-lg px-4"><i className="bi bi-calendar-check me-2" />Booking Sekarang</Link>
                <Link to="/treatment" className="btn btn-ghost btn-lg px-4">Lihat Treatment</Link>
              </div>
              <div className="d-flex gap-4 mt-4 flex-wrap text-muted small">
                <span><i className="bi bi-patch-check-fill text-rose me-1" />Dokter berpengalaman</span>
                <span><i className="bi bi-shield-check text-rose me-1" />Alat steril &amp; higienis</span>
                <span><i className="bi bi-clock text-rose me-1" />Booking tanpa antre</span>
              </div>
            </div>
            <div className="col-lg-6">
              <div className={`hero-visual ${foto.hero ? 'has-photo' : ''}`} style={foto.hero ? { backgroundImage: `url(${fotoUrl(foto.hero)})` } : undefined}>
                <span className="hero-orb o1" /><span className="hero-orb o2" /><span className="hero-orb o3" />
                <i className="bi bi-stars hero-glyph" />
                <div className="hero-badge b1"><i className="bi bi-calendar-check" />Booking Online 24 Jam</div>
                <div className="hero-badge b2"><i className="bi bi-droplet-half" />Skincare Pilihan Dokter</div>
                <div className="hero-badge b3"><i className="bi bi-heart-pulse" />Perawatan Aman</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="pub-container">
          <div className="section-head"><span className="eyebrow">Mengapa Kami</span><h2 className="font-serif">Perawatan yang Anda percaya</h2></div>
          <div className="row g-3">
            {CLINIC.fasilitas.map((f) => (
              <div className="col-sm-6 col-lg-3" key={f.judul}>
                <div className="card-clinic feature-box"><div className="ico"><i className={`bi ${f.icon}`} /></div><h6>{f.judul}</h6><p className="text-muted small mb-0">{f.teks}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {foto.galeri.length > 0 && (
        <section className="section">
          <div className="pub-container">
            <div className="section-head"><span className="eyebrow">Klinik Kami</span><h2 className="font-serif">Nyaman dari saat Anda datang</h2><p className="text-muted">Ruang perawatan yang bersih, tenang, dan privat.</p></div>
            <div className={`galeri-grid n${Math.min(foto.galeri.length, 3)}`}>
              {foto.galeri.map((f, i) => <img key={f} src={fotoUrl(f)} alt={`Suasana klinik ${i + 1}`} loading="lazy" />)}
            </div>
          </div>
        </section>
      )}

      {promo.data?.length > 0 && (
        <section className="section alt">
          <div className="pub-container">
            <div className="section-head">
              <span className="eyebrow">Promo</span>
              <h2 className="font-serif">Promo Ter-Hemat</h2>
              <p className="text-muted">Klik kode voucher untuk menyalin, lalu masukkan saat booking atau memesan.</p>
            </div>
            <div className="row g-4 justify-content-center">
              {promo.data.map((v) => (
                <div className={promo.data.length === 1 ? 'col-lg-8 col-xl-7' : 'col-lg-6'} key={v.kode}>
                  <PromoTicket v={v} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="pub-container">
          <div className="section-head"><span className="eyebrow">Treatment</span><h2 className="font-serif">Treatment Populer</h2><p className="text-muted">Paling banyak dipilih pasien kami.</p></div>
          {tr.loading ? <LoadingBlock /> : tr.error ? <ErrorBlock message={tr.error} onRetry={tr.reload} /> : (
            <>
              <div className="row g-3">{tr.data.slice(0, 6).map((t) => <div className="col-sm-6 col-lg-4" key={t.id_treatment}><TreatmentCard t={t} /></div>)}</div>
              <div className="text-center mt-4"><Link to="/treatment" className="btn btn-soft px-4">Lihat Semua Treatment <i className="bi bi-arrow-right ms-1" /></Link></div>
            </>
          )}
        </div>
      </section>

      <section className="section alt">
        <div className="pub-container">
          <div className="section-head"><span className="eyebrow">Cara Booking</span><h2 className="font-serif">Booking semudah 4 langkah</h2></div>
          <div className="row g-3">
            {STEPS.map((s, i) => (
              <div className="col-sm-6 col-lg-3" key={s.t}>
                <div className="card-clinic step-box"><div className="step-no">{i + 1}</div><h6><i className={`bi ${s.icon} me-2 text-rose`} />{s.t}</h6><p className="text-muted small mb-0">{s.d}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="pub-container">
          <div className="section-head"><span className="eyebrow">Skincare</span><h2 className="font-serif">Skincare Pilihan</h2><p className="text-muted">Lanjutkan perawatan di rumah dengan produk rekomendasi dokter.</p></div>
          {pr.loading ? <LoadingBlock /> : pr.error ? <ErrorBlock message={pr.error} onRetry={pr.reload} /> : (
            <>
              <div className="row g-3">{pr.data.slice(0, 4).map((p) => <div className="col-sm-6 col-lg-3" key={p.id_product}><ProductCard p={p} /></div>)}</div>
              <div className="text-center mt-4"><Link to="/skincare" className="btn btn-soft px-4">Lihat Semua Skincare <i className="bi bi-arrow-right ms-1" /></Link></div>
            </>
          )}
        </div>
      </section>

      <section className="section alt">
        <div className="pub-container">
          <div className="section-head"><span className="eyebrow">Tim Kami</span><h2 className="font-serif">Dokter &amp; Terapis</h2></div>
          {dk.loading ? <LoadingBlock /> : dk.error ? null : (
            <div className="row g-3 justify-content-center">
              {dk.data.map((d) => (
                <div className="col-sm-6 col-lg-4" key={d.id_user}>
                  <div className="card-clinic doc-card">
                    <DokterFoto d={d} ukuran="besar" />
                    <h6 className="mb-1">{d.nama_lengkap}</h6>
                    <div className="text-muted small mb-2">{d.spesialisasi || 'Dokter'}</div>
                    <span className="chip st-gold"><i className="bi bi-calendar-week" />{d.jadwal.length ? `Praktik ${d.jadwal.length} hari/minggu` : 'Jadwal segera hadir'}</span>
                    <div className="mt-3"><Link to={`/dokter-kami/${d.id_user}`} className="btn btn-sm btn-soft">Lihat profil</Link></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {faq.data?.length > 0 && (
        <section className="section">
          <div className="pub-container">
            <div className="row g-4 align-items-start">
              <div className="col-lg-4">
                <span className="eyebrow">FAQ</span>
                <h2 className="font-serif mt-1 mb-2">Pertanyaan Umum</h2>
                <p className="text-muted small mb-3">Jawaban cepat seputar booking, jadwal, pembayaran, dan produk skincare.</p>
                <div className="d-flex flex-wrap gap-2">
                  {faq.data.length > 5 && (
                    <Link to="/faq" className="btn btn-soft btn-sm px-3">Lihat Semua FAQ <i className="bi bi-arrow-right ms-1" /></Link>
                  )}
                  <a href={`https://wa.me/${CLINIC.whatsapp}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm px-3">
                    <i className="bi bi-whatsapp me-1 text-success" />Tanya Admin
                  </a>
                </div>
              </div>
              <div className="col-lg-8">
                <FaqAccordion items={faq.data.slice(0, 5)} />
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="pub-container">
          <div className="cta-band">
            <h2 className="font-serif mb-2">Siap tampil lebih percaya diri?</h2>
            <p className="mb-4" style={{ opacity: 0.9 }}>Amankan jadwal Anda sekarang. Jam yang sudah Anda pilih tidak akan bisa diambil orang lain.</p>
            <Link to="/booking" className="btn btn-light btn-lg px-4 fw-semibold" style={{ color: 'var(--rose-deep)' }}>Booking Sekarang</Link>
          </div>
        </div>
      </section>
    </>
  );
}
