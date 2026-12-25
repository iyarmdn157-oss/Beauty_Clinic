import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Modal from '../../components/Modal';
import { useToast } from '../../components/Feedback';

const JENIS_KULIT = ['Normal', 'Berminyak', 'Kering', 'Kombinasi', 'Sensitif'];

export default function ProfilKulit() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ jenis_kulit: '', alergi: '', catatan: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const r = await api.get('/profil-kulit/pasien', { params: q.trim() ? { q: q.trim() } : {} });
      setRows(r.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => { load(search); }, 250);
    return () => clearTimeout(t);
  }, [search, load]);

  const bukaEdit = (p) => {
    setSelected(p);
    setForm({ jenis_kulit: p.jenis_kulit || '', alergi: p.alergi || '', catatan: p.catatan || '' });
  };

  const simpan = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const r = await api.put(`/profil-kulit/${selected.id_user}`, form);
      toast.success(r.data.message);
      setSelected(null);
      load(search);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h3 className="font-serif">Profil Kulit &amp; Alergi</h3>
          <p>Catat jenis kulit, riwayat alergi, dan catatan khusus tiap pasien.</p>
        </div>
      </div>

      <div className="card-clinic">
        <div className="filter-bar">
          <div className="input-icon grow">
            <i className="bi bi-search" />
            <input className="form-control" placeholder="Cari pasien, jenis kulit, atau alergi..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {search && <button className="btn btn-ghost" onClick={() => setSearch('')}><i className="bi bi-x-circle me-1" />Reset</button>}
        </div>

        <div className="table-responsive">
          <table className="table table-clean">
            <thead>
              <tr><th>Pasien</th><th>Jenis Kulit</th><th>Alergi</th><th>Catatan</th><th>Diperbarui</th><th className="text-end">Aksi</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>}
              {!loading && rows.length === 0 && (
                <tr><td colSpan="6"><div className="empty-state"><i className="bi bi-clipboard2-heart" /><p className="mt-2 mb-0">Tidak ada data pasien.</p></div></td></tr>
              )}
              {!loading && rows.map((p) => (
                <tr key={p.id_user}>
                  <td>
                    <div className="fw-semibold">{p.nama_lengkap}</div>
                    <small className="text-muted">{p.no_hp || '-'}</small>
                  </td>
                  <td>{p.jenis_kulit ? <span className="chip st-rose">{p.jenis_kulit}</span> : <span className="text-muted">-</span>}</td>
                  <td style={{ maxWidth: 220 }}>{p.alergi || <span className="text-muted">-</span>}</td>
                  <td style={{ maxWidth: 220 }}><small>{p.catatan || '-'}</small></td>
                  <td><small className="text-muted">{p.diperbarui_oleh || '-'}</small></td>
                  <td className="text-end">
                    <button className="btn btn-soft btn-sm" onClick={() => bukaEdit(p)}><i className="bi bi-pencil-square me-1" />Atur</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <Modal open title={`Profil Kulit — ${selected.nama_lengkap}`} onClose={() => setSelected(null)}>
          <form onSubmit={simpan} className="row g-3">
            <div className="col-12">
              <label className="form-label">Jenis Kulit</label>
              <select className="form-select" value={form.jenis_kulit} onChange={(e) => setForm({ ...form, jenis_kulit: e.target.value })}>
                <option value="">-- Belum ditentukan --</option>
                {JENIS_KULIT.map((j) => <option key={j} value={j}>{j}</option>)}
              </select>
            </div>
            <div className="col-12">
              <label className="form-label">Riwayat Alergi</label>
              <textarea rows="2" className="form-control" value={form.alergi} onChange={(e) => setForm({ ...form, alergi: e.target.value })} placeholder="Contoh: alergi fragrance, retinol kadar tinggi..." />
            </div>
            <div className="col-12">
              <label className="form-label">Catatan Khusus</label>
              <textarea rows="3" className="form-control" value={form.catatan} onChange={(e) => setForm({ ...form, catatan: e.target.value })} placeholder="Catatan penting untuk perawatan berikutnya..." />
            </div>
            <div className="col-12 d-flex justify-content-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>Batal</button>
              <button className="btn btn-clinic" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan Profil'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
