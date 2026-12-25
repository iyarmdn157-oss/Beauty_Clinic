import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useConfirm, useToast } from '../../components/Feedback';

const KOSONG = { pertanyaan: '', jawaban: '', urutan: 0, aktif: true };

export default function FaqAdmin() {
  const toast = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState([]);
  const [form, setForm] = useState(KOSONG);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/admin/faq');
      setList(r.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const reset = () => { setForm(KOSONG); setEditId(null); };

  const simpan = async (e) => {
    e.preventDefault();
    try {
      const r = editId ? await api.put(`/admin/faq/${editId}`, form) : await api.post('/admin/faq', form);
      toast.success(r.data.message);
      reset();
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const edit = (item) => {
    setEditId(item.id_faq);
    setForm({ pertanyaan: item.pertanyaan, jawaban: item.jawaban, urutan: item.urutan, aktif: !!item.aktif });
    window.scrollTo(0, 0);
  };

  const hapus = async (item) => {
    if (!(await confirm({ title: 'Hapus FAQ', message: `Hapus pertanyaan "${item.pertanyaan}"?`, confirmText: 'Hapus' }))) return;
    try {
      await api.delete(`/admin/faq/${item.id_faq}`);
      toast.success('FAQ dihapus.');
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h3 className="font-serif">Kelola FAQ Klinik</h3>
          <p>Pertanyaan umum yang tampil di halaman publik FAQ.</p>
        </div>
        <Link to="/faq" target="_blank" className="btn btn-soft"><i className="bi bi-box-arrow-up-right me-2" />Lihat Halaman FAQ</Link>
      </div>

      <form onSubmit={simpan} className="card-clinic card-body-pad mb-3">
        <div className="row g-3">
          <div className="col-md-8">
            <label className="form-label">Pertanyaan</label>
            <input className="form-control" value={form.pertanyaan} onChange={(e) => setForm({ ...form, pertanyaan: e.target.value })} required />
          </div>
          <div className="col-md-2">
            <label className="form-label">Urutan</label>
            <input type="number" min="0" className="form-control" value={form.urutan} onChange={(e) => setForm({ ...form, urutan: e.target.value })} />
          </div>
          <div className="col-md-2 d-flex align-items-end">
            <label className="d-flex gap-2">
              <input type="checkbox" className="form-check-input" checked={form.aktif} onChange={(e) => setForm({ ...form, aktif: e.target.checked })} />Aktif
            </label>
          </div>
          <div className="col-12">
            <label className="form-label">Jawaban</label>
            <textarea rows="3" className="form-control" value={form.jawaban} onChange={(e) => setForm({ ...form, jawaban: e.target.value })} required />
          </div>
          <div className="col-12 d-flex gap-2">
            <button className="btn btn-clinic">{editId ? 'Simpan Perubahan' : 'Tambah FAQ'}</button>
            {editId && <button type="button" className="btn btn-ghost" onClick={reset}>Batal</button>}
          </div>
        </div>
      </form>

      <div className="card-clinic">
        <div className="table-responsive">
          <table className="table table-clean">
            <thead><tr><th style={{ width: 70 }}>Urutan</th><th>Pertanyaan</th><th>Jawaban</th><th>Status</th><th className="text-end">Aksi</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan="5" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>}
              {!loading && list.length === 0 && (
                <tr><td colSpan="5"><div className="empty-state"><i className="bi bi-question-circle" /><p className="mt-2 mb-0">Belum ada FAQ.</p></div></td></tr>
              )}
              {!loading && list.map((item) => (
                <tr key={item.id_faq}>
                  <td>{item.urutan}</td>
                  <td className="fw-semibold">{item.pertanyaan}</td>
                  <td style={{ maxWidth: 340 }}><small>{item.jawaban}</small></td>
                  <td><span className={`chip ${item.aktif ? 'st-success' : 'st-muted'}`}>{item.aktif ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td className="text-end text-nowrap">
                    <button className="btn btn-sm btn-ghost me-1" onClick={() => edit(item)}>Ubah</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => hapus(item)}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
