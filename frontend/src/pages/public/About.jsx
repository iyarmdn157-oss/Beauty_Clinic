import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../../hooks';
import { CLINIC } from '../../config';
import { DokterFoto } from '../../components/Foto';

const FAQ = [
  { q: 'Apakah saya harus membuat akun untuk booking atau memesan?', a: 'Ya. Melihat website bebas tanpa akun, tetapi untuk booking treatment atau memesan produk Anda perlu daftar dan masuk. Profil serta riwayat pesanan dan treatment bisa dilihat di Akun Saya.' },
  { q: 'Apakah harus booking sebelum datang?', a: 'Disarankan. Dengan booking online, jam Anda dikunci sehingga tidak perlu antre dan tidak bentrok dengan pasien lain.' },
  { q: 'Bagaimana cara pembayaran?', a: 'Pembayaran dilakukan langsung di klinik setelah treatment, bisa tunai, transfer, QRIS, atau debit.' },
  { q: 'Bisakah membatalkan booking?', a: 'Bisa, lewat menu Lacak Pesanan atau Akun Saya hingga 2 jam sebelum jadwal. Setelah itu mohon hubungi klinik via WhatsApp/telepon.' },
  { q: 'Bagaimana jika jam yang saya inginkan sudah penuh?', a: 'Jam yang sudah dibooking akan tampil abu-abu. Silakan pilih jam lain, dokter lain, atau tanggal lain.' },
  { q: 'Bagaimana cara membeli produk skincare?', a: 'Klik Pesan pada produk, masuk ke akun Anda, lalu pilih ambil di klinik atau kirim ke alamat. Stok langsung dicadangkan. Ongkir dihitung otomatis sesuai wilayah pengiriman.' },
];

export default function About() {
  const dk = useFetch('/public/doctors');
  const [open, setOpen] = useState(0);

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / Tentang Kami</div>
          <h1 className="font-serif">Tentang {CLINIC.tagline}</h1>
          <p className="text-muted mb-0">{CLINIC.slogan}</p>
        </div>
      </div>

      <div className="pub-container py-5">
        <div className="row g-4 align-items-center mb-5">
          <div className="col-lg-6">
            <span className="eyebrow">Profil Klinik</span>
            <h2 className="font-serif mt-2">Klinik kecantikan yang mengutamakan keamanan &amp; hasil nyata</h2>
            <p className="text-muted">{CLINIC.deskripsi}</p>
            <p className="text-muted">Kami percaya setiap kulit unik. Karena itu setiap perawatan diawali konsultasi dan disesuaikan dengan kondisi kulit Anda, bukan sekadar paket seragam.</p>
          </div>
          <div className="col-lg-6">
            <div className="row g-3">
              {CLINIC.fasilitas.map((f) => (
                <div className="col-6" key={f.judul}>
                  <div className="card-clinic feature-box" style={{ padding: '1.2rem 1rem' }}><div className="ico" style={{ width: 48, height: 48, fontSize: '1.2rem' }}><i className={`bi ${f.icon}`} /></div><h6 className="small mb-0">{f.judul}</h6></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="row g-4 mb-5">
          <div className="col-lg-6">
            <div className="card-clinic card-body-pad h-100">
              <h5 className="font-serif mb-3"><i className="bi bi-geo-alt text-rose me-2" />Lokasi &amp; Kontak</h5>
              <div className="mb-2"><i className="bi bi-pin-map me-2 text-muted" />{CLINIC.alamat}</div>
              <div className="mb-2"><i className="bi bi-telephone me-2 text-muted" />{CLINIC.telp}</div>
              <div className="mb-2"><i className="bi bi-envelope me-2 text-muted" />{CLINIC.email}</div>
              <div className="mb-3"><i className="bi bi-instagram me-2 text-muted" />{CLINIC.instagram}</div>
              <a className="btn btn-clinic" href={`https://wa.me/${CLINIC.whatsapp}`} target="_blank" rel="noreferrer"><i className="bi bi-whatsapp me-2" />Chat WhatsApp</a>
              <a className="btn btn-ghost ms-2" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(CLINIC.alamat)}`} target="_blank" rel="noreferrer"><i className="bi bi-map me-2" />Buka Peta</a>
            </div>
          </div>
          <div className="col-lg-6">
            <div className="card-clinic card-body-pad h-100">
              <h5 className="font-serif mb-3"><i className="bi bi-clock text-rose me-2" />Jam Operasional</h5>
              {CLINIC.jamOperasional.map((j) => (
                <div key={j.hari} className="d-flex justify-content-between py-2 border-bottom"><span>{j.hari}</span><strong>{j.jam}</strong></div>
              ))}
              <p className="small text-muted mt-3 mb-0">Jam praktik tiap dokter dapat berbeda. Jam kosong yang tersedia selalu terlihat saat Anda melakukan booking.</p>
            </div>
          </div>
        </div>

        <div className="section-head"><span className="eyebrow">Tim Kami</span><h2 className="font-serif">Dokter &amp; Jadwal Praktik</h2></div>
        <div className="row g-3 mb-5 justify-content-center">
          {(dk.data || []).map((d) => (
            <div className="col-md-6 col-lg-4" key={d.id_user}>
              <div className="card-clinic doc-card">
                <DokterFoto d={d} ukuran="besar" />
                <h6 className="mb-1">{d.nama_lengkap}</h6>
                <div className="text-muted small mb-2">{d.spesialisasi || 'Dokter'}</div>
                <div className="mb-3"><Link to={`/dokter-kami/${d.id_user}`} className="btn btn-sm btn-soft">Lihat profil</Link></div>
                <div className="small text-start">
                  {d.jadwal.length === 0 ? <span className="text-muted">Jadwal belum tersedia</span> : d.jadwal.map((j) => (
                    <div key={j.hari} className="d-flex justify-content-between border-top py-1"><span>{j.hari}</span><span className="text-muted">{j.mulai} – {j.selesai}</span></div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="section-head"><span className="eyebrow">FAQ</span><h2 className="font-serif">Pertanyaan Umum</h2></div>
        <div style={{ maxWidth: 760, margin: '0 auto' }}>
          {FAQ.map((f, i) => (
            <div className="faq-item" key={f.q}>
              <button onClick={() => setOpen(open === i ? -1 : i)}>{f.q}<i className={`bi ${open === i ? 'bi-dash-lg' : 'bi-plus-lg'}`} /></button>
              {open === i && <div className="ans">{f.a}</div>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
