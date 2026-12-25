import { Link, useParams } from 'react-router-dom';
import { useFetch } from '../../hooks';
import { ErrorBlock, LoadingBlock } from '../../components/Cards';
import { DokterFoto } from '../../components/Foto';

function Poin({ judul, ikon, items }) {
  if (!items.length) return null;
  return (
    <div className="card-clinic card-body-pad mb-3">
      <h5 className="mb-3"><i className={`bi ${ikon} me-2 text-rose`} />{judul}</h5>
      <ul className="daftar-poin">
        {items.map((x, i) => <li key={i}><i className="bi bi-check2-circle" /><span>{x}</span></li>)}
      </ul>
    </div>
  );
}

export default function DokterProfil() {
  const { id } = useParams();
  const { data: d, loading, error, reload } = useFetch(`/public/dokter-profil/${id}`);

  if (loading) return <div className="pub-container py-5"><LoadingBlock /></div>;
  if (error) return <div className="pub-container py-4"><ErrorBlock message={error} onRetry={reload} /><Link to="/tentang" className="btn btn-soft">← Kembali ke Tentang Kami</Link></div>;

  const kosong = !d.bio && !d.pendidikan.length && !d.pengalaman.length && !d.keahlian.length;

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / <Link to="/tentang">Tentang Kami</Link> / {d.nama_lengkap}</div>
          <h1 className="font-serif">{d.nama_lengkap}</h1>
          <span className="chip st-rose">{d.spesialisasi || 'Dokter'}</span>
        </div>
      </div>

      <section className="section">
        <div className="pub-container">
          <div className="row g-4">
            <div className="col-lg-4">
              <div className="card-clinic card-body-pad text-center">
                <DokterFoto d={d} ukuran="profil" />
                <h5 className="mb-1">{d.nama_lengkap}</h5>
                <div className="text-muted small mb-3">{d.spesialisasi || 'Dokter'}</div>
                {d.pengalaman_tahun != null && (
                  <div className="info-tile mb-3"><small>Pengalaman</small><strong>{d.pengalaman_tahun} tahun</strong></div>
                )}
                <div className="small text-start mb-3">
                  <div className="fw-semibold mb-1"><i className="bi bi-calendar-week me-2" />Jadwal Praktik</div>
                  {d.jadwal.length === 0 ? <span className="text-muted">Jadwal belum tersedia</span> : d.jadwal.map((j) => (
                    <div key={j.hari} className="d-flex justify-content-between border-top py-1"><span>{j.hari}</span><span className="text-muted">{j.mulai} – {j.selesai}</span></div>
                  ))}
                </div>
                <Link to="/booking" className="btn btn-clinic w-100">Buat Janji Temu</Link>
              </div>
            </div>

            <div className="col-lg-8">
              {d.bio && (
                <div className="card-clinic card-body-pad mb-3">
                  <h5 className="mb-2"><i className="bi bi-person-heart me-2 text-rose" />Tentang Dokter</h5>
                  <p className="mb-0" style={{ whiteSpace: 'pre-line' }}>{d.bio}</p>
                </div>
              )}
              <Poin judul="Pendidikan" ikon="bi-mortarboard" items={d.pendidikan} />
              <Poin judul="Pengalaman" ikon="bi-briefcase" items={d.pengalaman} />
              {d.keahlian.length > 0 && (
                <div className="card-clinic card-body-pad mb-3">
                  <h5 className="mb-3"><i className="bi bi-stars me-2 text-rose" />Keahlian</h5>
                  <div className="d-flex flex-wrap gap-2">{d.keahlian.map((k, i) => <span key={i} className="chip st-gold">{k}</span>)}</div>
                </div>
              )}
              {kosong && <div className="card-clinic card-body-pad text-muted">Profil lengkap dokter segera hadir.</div>}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
