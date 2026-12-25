import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useToast } from '../../components/Feedback';

function formatWaktu(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return `${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;
}

export default function RiwayatStok() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [rows, setRows] = useState([]);
  const [filterProduk, setFilterProduk] = useState('');
  const [form, setForm] = useState({ id_product: '', tipe: 'Masuk', jumlah: '', keterangan: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(() => {
    api.get('/products').then((r) => setProducts(r.data)).catch((err) => toast.error(errMsg(err)));
  }, [toast]);

  const loadRiwayat = useCallback(async (idProd = '') => {
    setLoading(true);
    try {
      const r = await api.get('/admin/riwayat-stok', { params: idProd ? { id_product: idProd } : {} });
      setRows(r.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { loadProducts(); }, [loadProducts]);
  useEffect(() => { loadRiwayat(filterProduk); }, [filterProduk, loadRiwayat]);

  const simpan = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await api.post('/admin/riwayat-stok', {
        id_product: Number(form.id_product),
        tipe: form.tipe,
        jumlah: Number(form.jumlah),
        keterangan: form.keterangan,
      });
      toast.success(`${r.data.message} (${r.data.stok_sebelum} → ${r.data.stok_sesudah})`);
      setForm({ id_product: form.id_product, tipe: 'Masuk', jumlah: '', keterangan: '' });
      loadProducts();
      loadRiwayat(filterProduk);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const badge = (t) => (t === 'Masuk' ? 'st-success' : t === 'Keluar' ? 'st-danger' : 'st-warning');

  return (
    <div>
      <div className="page-header">
        <div>
          <h3 className="font-serif">Riwayat Stok Produk</h3>
          <p>Catat restock, pengurangan manual, atau hasil stok opname.</p>
        </div>
      </div>

      <form onSubmit={simpan} className="card-clinic card-body-pad mb-3">
        <div className="row g-3 align-items-end">
          <div className="col-md-4">
            <label className="form-label">Produk</label>
            <select className="form-select" value={form.id_product} onChange={(e) => setForm({ ...form, id_product: e.target.value })} required>
              <option value="">-- Pilih Produk --</option>
              {products.map((p) => <option key={p.id_product} value={p.id_product}>{p.nama_produk} (stok: {p.stok})</option>)}
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label">Tipe</label>
            <select className="form-select" value={form.tipe} onChange={(e) => setForm({ ...form, tipe: e.target.value })}>
              <option value="Masuk">Masuk</option>
              <option value="Keluar">Keluar</option>
              <option value="Opname">Opname</option>
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label">{form.tipe === 'Opname' ? 'Stok Akhir' : 'Jumlah'}</label>
            <input type="number" min={form.tipe === 'Opname' ? 0 : 1} className="form-control" value={form.jumlah} onChange={(e) => setForm({ ...form, jumlah: e.target.value })} required />
          </div>
          <div className="col-md-4">
            <label className="form-label">Keterangan</label>
            <input className="form-control" value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} placeholder="Restock supplier / barang rusak / opname" />
          </div>
          <div className="col-12">
            <button className="btn btn-clinic" disabled={saving}>{saving ? 'Menyimpan...' : 'Catat Mutasi Stok'}</button>
          </div>
        </div>
      </form>

      <div className="card-clinic">
        <div className="filter-bar">
          <select className="form-select fixed" value={filterProduk} onChange={(e) => setFilterProduk(e.target.value)}>
            <option value="">Semua Produk</option>
            {products.map((p) => <option key={p.id_product} value={p.id_product}>{p.nama_produk}</option>)}
          </select>
          {filterProduk && <button className="btn btn-ghost" onClick={() => setFilterProduk('')}><i className="bi bi-x-circle me-1" />Reset</button>}
        </div>

        <div className="table-responsive">
          <table className="table table-clean">
            <thead>
              <tr><th>Waktu</th><th>Produk</th><th>Tipe</th><th>Jumlah</th><th>Perubahan</th><th>Keterangan</th><th>Petugas</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="7" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>}
              {!loading && rows.length === 0 && (
                <tr><td colSpan="7"><div className="empty-state"><i className="bi bi-box-seam" /><p className="mt-2 mb-0">Belum ada riwayat mutasi stok.</p></div></td></tr>
              )}
              {!loading && rows.map((r) => (
                <tr key={r.id_riwayat}>
                  <td className="text-nowrap text-muted">{formatWaktu(r.waktu)}</td>
                  <td className="fw-semibold">{r.nama_produk}</td>
                  <td><span className={`chip ${badge(r.tipe)}`}>{r.tipe}</span></td>
                  <td>{r.jumlah}</td>
                  <td className="text-nowrap">{r.stok_sebelum} → <strong>{r.stok_sesudah}</strong></td>
                  <td>{r.keterangan || '-'}</td>
                  <td>{r.nama_user || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
