import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import Modal from '../../components/Modal';
import Pagination, { usePagination } from '../../components/Pagination';
import { useConfirm, useToast } from '../../components/Feedback';
import FotoField, { RowThumb, hapusFotoItem, uploadFotoBaru } from '../../components/FotoField';
import { LOW_STOCK_LIMIT, PRODUCT_CATEGORIES } from '../../config';
import { rupiah } from '../../utils';

const EMPTY = { nama_produk: '', kategori: 'Serum', stok: '', harga: '', deskripsi: '', cara_pakai: '', komposisi: '' };
const stokState = (s) => (s <= 0 ? 'habis' : s <= LOW_STOCK_LIMIT ? 'menipis' : 'aman');

export default function Products() {
  const toast = useToast();
  const confirm = useConfirm();
  const [params] = useSearchParams();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [kategori, setKategori] = useState('');
  const [stokFilter, setStokFilter] = useState(params.get('stok') || ''); // dari link Dashboard: ?stok=menipis
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [fotoBaru, setFotoBaru] = useState(null); // foto yang dipilih saat menambah produk baru
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setList((await api.get('/products')).data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const categories = useMemo(() => [...new Set([...PRODUCT_CATEGORIES, ...list.map((i) => i.kategori).filter(Boolean)])], [list]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((i) => {
      if (kategori && i.kategori !== kategori) return false;
      if (q && !i.nama_produk.toLowerCase().includes(q)) return false;
      if (stokFilter === 'menipis') return i.stok <= LOW_STOCK_LIMIT;
      if (stokFilter === 'habis') return i.stok <= 0;
      if (stokFilter === 'aman') return i.stok > LOW_STOCK_LIMIT;
      return true;
    });
  }, [list, search, kategori, stokFilter]);

  const { pageItems, offset, resetPage, pagerProps } = usePagination(filtered, 8);
  useEffect(() => { resetPage(); }, [search, kategori, stokFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const lowCount = list.filter((i) => i.stok <= LOW_STOCK_LIMIT).length;

  const openAdd = () => { setEditId(null); setForm(EMPTY); setFotoBaru(null); setModal(true); };
  const openEdit = (item) => {
    setEditId(item.id_product);
    setFotoBaru(null);
    setForm({ nama_produk: item.nama_produk, kategori: item.kategori || 'Lainnya', stok: item.stok, harga: Number(item.harga), deskripsi: item.deskripsi || '', cara_pakai: item.cara_pakai || '', komposisi: item.komposisi || '' });
    setModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editId) {
        await api.put(`/products/${editId}`, form);
      } else {
        const r = await api.post('/products', form);
        if (fotoBaru) {
          try { await uploadFotoBaru('produk', r.data.id, fotoBaru); } catch (errFoto) {
            toast.error(`Produk tersimpan, tetapi foto gagal diunggah: ${errFoto.response ? errMsg(errFoto) : errFoto.message}. Silakan unggah lewat tombol Edit.`);
          }
        }
      }
      toast.success(editId ? 'Produk berhasil diperbarui.' : 'Produk baru berhasil ditambahkan.');
      setModal(false);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!(await confirm({ title: 'Hapus Produk', message: `Hapus produk "${item.nama_produk}" dari daftar skincare?`, confirmText: 'Ya, Hapus' }))) return;
    try {
      await api.delete(`/products/${item.id_product}`);
      hapusFotoItem('produk', item.id_product); // bersihkan fotonya juga
      toast.success('Produk berhasil dihapus.');
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div><h3 className="font-serif">Stok Produk Skincare</h3><p>Pantau persediaan dan harga produk skincare klinik.</p></div>
        <button className="btn btn-clinic" onClick={openAdd}><i className="bi bi-plus-lg me-2" />Tambah Produk</button>
      </div>

      {lowCount > 0 && (
        <div className="alert d-flex align-items-center gap-2 py-2 mb-3" style={{ background: '#fbefd8', border: '1px solid #f1d9a8', color: '#7a5410' }}>
          <i className="bi bi-exclamation-triangle-fill" />
          <span><strong>{lowCount} produk</strong> memiliki stok menipis (≤ {LOW_STOCK_LIMIT} pcs).</span>
          <button className="btn btn-sm btn-soft ms-auto" onClick={() => setStokFilter('menipis')}>Tampilkan</button>
        </div>
      )}

      <div className="card-clinic">
        <div className="filter-bar">
          <div className="input-icon grow">
            <i className="bi bi-search" />
            <input className="form-control" placeholder="Cari nama produk..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="form-select fixed" value={kategori} onChange={(e) => setKategori(e.target.value)}>
            <option value="">Semua Kategori</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="form-select fixed" value={stokFilter} onChange={(e) => setStokFilter(e.target.value)}>
            <option value="">Semua Stok</option>
            <option value="aman">Stok Aman</option>
            <option value="menipis">Stok Menipis (≤ {LOW_STOCK_LIMIT})</option>
            <option value="habis">Stok Habis</option>
          </select>
          {(search || kategori || stokFilter) && <button className="btn btn-ghost" onClick={() => { setSearch(''); setKategori(''); setStokFilter(''); }}><i className="bi bi-x-circle me-1" />Reset</button>}
        </div>

        <div className="table-responsive">
          <table className="table table-clean">
            <thead><tr><th style={{ width: 60 }}>No</th><th>Nama Produk</th><th>Kategori</th><th>Sisa Stok</th><th>Harga</th><th className="text-end">Aksi</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan="6"><div className="empty-state"><i className="bi bi-search" /><p className="mt-2 mb-0">Tidak ada produk yang cocok.</p></div></td></tr>}
              {pageItems.map((item, idx) => {
                const st = stokState(item.stok);
                return (
                  <tr key={item.id_product}>
                    <td className="text-muted">{offset + idx + 1}</td>
                    <td className="fw-semibold"><RowThumb jenis="produk" id={item.id_product} />{item.nama_produk}</td>
                    <td><span className="chip st-gold">{item.kategori || 'Lainnya'}</span></td>
                    <td><span className={`chip ${st === 'aman' ? 'st-success' : st === 'menipis' ? 'st-warning' : 'st-danger'}`}>{st === 'habis' ? 'Habis' : `${item.stok} pcs`}{st === 'menipis' && ' · menipis'}</span></td>
                    <td className="fw-semibold">{rupiah(item.harga)}</td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-icon edit me-2" onClick={() => openEdit(item)} title="Edit"><i className="bi bi-pencil-square" /></button>
                      <button className="btn btn-icon del" onClick={() => handleDelete(item)} title="Hapus"><i className="bi bi-trash3" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination {...pagerProps} />
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? 'Edit Produk Skincare' : 'Tambah Produk Skincare'}
        footer={<><button className="btn btn-ghost" onClick={() => setModal(false)}>Batal</button><button form="form-product" className="btn btn-clinic" disabled={saving}>{saving ? 'Menyimpan...' : editId ? 'Simpan Perubahan' : 'Tambah Produk'}</button></>}>
        <form id="form-product" onSubmit={handleSubmit} className="row g-3">
          <div className="col-12">
            <label className="form-label">Nama Produk</label>
            <input className="form-control" placeholder="cth: Vitamin C Brightening Serum" value={form.nama_produk} onChange={(e) => setForm({ ...form, nama_produk: e.target.value })} required />
          </div>
          <div className="col-12">
            <label className="form-label">Kategori</label>
            <select className="form-select" value={form.kategori} onChange={(e) => setForm({ ...form, kategori: e.target.value })}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label">Stok Tersedia (pcs)</label>
            <input type="number" min="0" className="form-control" value={form.stok} onChange={(e) => setForm({ ...form, stok: e.target.value })} required />
          </div>
          <div className="col-md-6">
            <label className="form-label">Harga Satuan (Rp)</label>
            <input type="number" min="0" className="form-control" value={form.harga} onChange={(e) => setForm({ ...form, harga: e.target.value })} required />
          </div>
          <div className="col-12">
            <label className="form-label">Deskripsi <small className="text-muted fw-normal">(tampil di website pasien)</small></label>
            <textarea className="form-control" rows="2" value={form.deskripsi} onChange={(e) => setForm({ ...form, deskripsi: e.target.value })} />
          </div>
          <div className="col-12">
            <label className="form-label">Cara Pakai</label>
            <textarea className="form-control" rows="2" value={form.cara_pakai} onChange={(e) => setForm({ ...form, cara_pakai: e.target.value })} />
          </div>
          <div className="col-12">
            <label className="form-label">Komposisi Utama <small className="text-muted fw-normal">(pisahkan dengan koma)</small></label>
            <input className="form-control" value={form.komposisi} onChange={(e) => setForm({ ...form, komposisi: e.target.value })} placeholder="Niacinamide 10%, zinc PCA, panthenol" />
          </div>
          <FotoField jenis="produk" idRef={editId} pending={fotoBaru} onPending={setFotoBaru} label="Foto Produk" petunjuk="Foto persegi dengan latar putih atau polos paling pas. Tampil di website pasien." />
        </form>
      </Modal>
    </div>
  );
}
