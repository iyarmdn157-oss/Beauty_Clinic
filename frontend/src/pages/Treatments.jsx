import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../api';
import Modal from '../components/Modal';
import Pagination, { usePagination } from '../components/Pagination';
import { useConfirm, useToast } from '../components/Feedback';
import { TREATMENT_CATEGORIES } from '../config';
import { rupiah } from '../utils';

const EMPTY = { nama_treatment: '', kategori: 'Brightening', durasi_menit: 60, harga: '' };

export default function Treatments() {
  const toast = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [kategori, setKategori] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setList((await api.get('/treatments')).data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  // kategori = gabungan daftar bawaan + kategori yang ada di database
  const categories = useMemo(() => [...new Set([...TREATMENT_CATEGORIES, ...list.map((i) => i.kategori)])], [list]);

  // Search real-time + filter kategori
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((i) => (!kategori || i.kategori === kategori) && (!q || i.nama_treatment.toLowerCase().includes(q)));
  }, [list, search, kategori]);

  const { pageItems, offset, resetPage, pagerProps } = usePagination(filtered, 8);
  useEffect(() => { resetPage(); }, [search, kategori]); // eslint-disable-line react-hooks/exhaustive-deps

  const openAdd = () => { setEditId(null); setForm(EMPTY); setModal(true); };
  const openEdit = (item) => {
    setEditId(item.id_treatment);
    setForm({ nama_treatment: item.nama_treatment, kategori: item.kategori, durasi_menit: item.durasi_menit, harga: Number(item.harga) });
    setModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editId) await api.put(`/treatments/${editId}`, form);
      else await api.post('/treatments', form);
      toast.success(editId ? 'Treatment berhasil diperbarui.' : 'Treatment baru berhasil ditambahkan.');
      setModal(false);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!(await confirm({ title: 'Hapus Treatment', message: `Hapus layanan "${item.nama_treatment}"? Tindakan ini tidak dapat dibatalkan.`, confirmText: 'Ya, Hapus' }))) return;
    try {
      await api.delete(`/treatments/${item.id_treatment}`);
      toast.success('Treatment berhasil dihapus.');
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div><h3 className="font-serif">Layanan Treatment</h3><p>Kelola paket perawatan wajah &amp; estetika klinik.</p></div>
        <button className="btn btn-clinic" onClick={openAdd}><i className="bi bi-plus-lg me-2" />Tambah Treatment</button>
      </div>

      <div className="card-clinic">
        <div className="filter-bar">
          <div className="input-icon grow">
            <i className="bi bi-search" />
            <input className="form-control" placeholder="Cari nama treatment..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="form-select fixed" value={kategori} onChange={(e) => setKategori(e.target.value)}>
            <option value="">Semua Kategori</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          {(search || kategori) && <button className="btn btn-ghost" onClick={() => { setSearch(''); setKategori(''); }}><i className="bi bi-x-circle me-1" />Reset</button>}
        </div>

        <div className="table-responsive">
          <table className="table table-clean">
            <thead><tr><th style={{ width: 60 }}>No</th><th>Nama Treatment</th><th>Kategori</th><th>Durasi</th><th>Harga</th><th className="text-end">Aksi</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan="6"><div className="empty-state"><i className="bi bi-search" /><p className="mt-2 mb-0">Tidak ada treatment yang cocok.</p></div></td></tr>}
              {pageItems.map((item, idx) => (
                <tr key={item.id_treatment}>
                  <td className="text-muted">{offset + idx + 1}</td>
                  <td className="fw-semibold">{item.nama_treatment}</td>
                  <td><span className="chip st-rose">{item.kategori}</span></td>
                  <td><i className="bi bi-clock me-1 text-muted" />{item.durasi_menit} menit</td>
                  <td className="fw-semibold">{rupiah(item.harga)}</td>
                  <td className="text-end text-nowrap">
                    <button className="btn btn-icon edit me-2" onClick={() => openEdit(item)} title="Edit"><i className="bi bi-pencil-square" /></button>
                    <button className="btn btn-icon del" onClick={() => handleDelete(item)} title="Hapus"><i className="bi bi-trash3" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination {...pagerProps} />
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title={editId ? 'Edit Treatment' : 'Tambah Treatment Baru'}
        footer={<><button className="btn btn-ghost" onClick={() => setModal(false)}>Batal</button><button form="form-treatment" className="btn btn-clinic" disabled={saving}>{saving ? 'Menyimpan...' : editId ? 'Simpan Perubahan' : 'Tambah Treatment'}</button></>}>
        <form id="form-treatment" onSubmit={handleSubmit} className="row g-3">
          <div className="col-12">
            <label className="form-label">Nama Treatment</label>
            <input className="form-control" placeholder="cth: Pico Laser Pigmentasi" value={form.nama_treatment} onChange={(e) => setForm({ ...form, nama_treatment: e.target.value })} required />
          </div>
          <div className="col-md-6">
            <label className="form-label">Kategori</label>
            <select className="form-select" value={form.kategori} onChange={(e) => setForm({ ...form, kategori: e.target.value })}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label">Durasi (menit)</label>
            <input type="number" min="1" className="form-control" value={form.durasi_menit} onChange={(e) => setForm({ ...form, durasi_menit: e.target.value })} required />
          </div>
          <div className="col-12">
            <label className="form-label">Harga (Rp)</label>
            <input type="number" min="0" className="form-control" placeholder="350000" value={form.harga} onChange={(e) => setForm({ ...form, harga: e.target.value })} required />
          </div>
        </form>
      </Modal>
    </div>
  );
}
