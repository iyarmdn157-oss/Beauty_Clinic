import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../../hooks';
import { ErrorBlock, LoadingBlock, ProductCard } from '../../components/Cards';

export default function ProductList() {
  const { data, loading, error, reload } = useFetch('/public/products');
  const [search, setSearch] = useState('');
  const [kategori, setKategori] = useState('');
  const [sort, setSort] = useState('baru');

  const categories = useMemo(() => [...new Set((data || []).map((p) => p.kategori || 'Lainnya'))], [data]);
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const arr = (data || []).filter((p) => (!kategori || (p.kategori || 'Lainnya') === kategori) && (!q || p.nama_produk.toLowerCase().includes(q)));
    if (sort === 'murah') arr.sort((a, b) => a.harga - b.harga);
    if (sort === 'mahal') arr.sort((a, b) => b.harga - a.harga);
    return arr;
  }, [data, search, kategori, sort]);

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / Skincare</div>
          <h1 className="font-serif">Produk Skincare</h1>
          <p className="text-muted mb-0">Rekomendasi dokter untuk menunjang perawatan di rumah.</p>
        </div>
      </div>
      <div className="pub-container py-4">
        <div className="row g-2 align-items-center mb-3">
          <div className="col-md-6"><div className="input-icon"><i className="bi bi-search" /><input className="form-control" placeholder="Cari produk skincare..." value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
          <div className="col-md-3 ms-md-auto">
            <select className="form-select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="baru">Terbaru</option><option value="murah">Harga terendah</option><option value="mahal">Harga tertinggi</option>
            </select>
          </div>
        </div>
        <div className="chip-filter mb-4">
          <button className={!kategori ? 'active' : ''} onClick={() => setKategori('')}>Semua</button>
          {categories.map((c) => <button key={c} className={kategori === c ? 'active' : ''} onClick={() => setKategori(c)}>{c}</button>)}
        </div>
        {loading ? <LoadingBlock /> : error ? <ErrorBlock message={error} onRetry={reload} /> : list.length === 0 ? (
          <div className="empty-state"><i className="bi bi-search" /><p className="mt-2">Produk tidak ditemukan.</p></div>
        ) : (
          <div className="row g-3">{list.map((p) => <div className="col-sm-6 col-lg-3" key={p.id_product}><ProductCard p={p} /></div>)}</div>
        )}
      </div>
    </>
  );
}
