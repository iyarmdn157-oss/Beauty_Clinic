import { useMemo, useState } from 'react';
import { useFetch } from '../../hooks';
import { ErrorBlock, LoadingBlock, TreatmentCard } from '../../components/Cards';
import { Link } from 'react-router-dom';

export default function TreatmentList() {
  const { data, loading, error, reload } = useFetch('/public/treatments');
  const [search, setSearch] = useState('');
  const [kategori, setKategori] = useState('');
  const [sort, setSort] = useState('populer');

  const categories = useMemo(() => [...new Set((data || []).map((t) => t.kategori))], [data]);
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const arr = (data || []).filter((t) => (!kategori || t.kategori === kategori) && (!q || t.nama_treatment.toLowerCase().includes(q)));
    if (sort === 'murah') arr.sort((a, b) => a.harga - b.harga);
    if (sort === 'mahal') arr.sort((a, b) => b.harga - a.harga);
    return arr;
  }, [data, search, kategori, sort]);

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / Treatment</div>
          <h1 className="font-serif">Layanan Treatment</h1>
          <p className="text-muted mb-0">Pilih perawatan sesuai kebutuhan kulit Anda.</p>
        </div>
      </div>
      <div className="pub-container py-4">
        <div className="row g-2 align-items-center mb-3">
          <div className="col-md-6"><div className="input-icon"><i className="bi bi-search" /><input className="form-control" placeholder="Cari treatment..." value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
          <div className="col-md-3 ms-md-auto">
            <select className="form-select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="populer">Paling populer</option><option value="murah">Harga terendah</option><option value="mahal">Harga tertinggi</option>
            </select>
          </div>
        </div>
        <div className="chip-filter mb-4">
          <button className={!kategori ? 'active' : ''} onClick={() => setKategori('')}>Semua</button>
          {categories.map((c) => <button key={c} className={kategori === c ? 'active' : ''} onClick={() => setKategori(c)}>{c}</button>)}
        </div>
        {loading ? <LoadingBlock /> : error ? <ErrorBlock message={error} onRetry={reload} /> : list.length === 0 ? (
          <div className="empty-state"><i className="bi bi-search" /><p className="mt-2">Treatment tidak ditemukan.</p></div>
        ) : (
          <div className="row g-3">{list.map((t) => <div className="col-sm-6 col-lg-4" key={t.id_treatment}><TreatmentCard t={t} /></div>)}</div>
        )}
      </div>
    </>
  );
}
