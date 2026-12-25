import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import InvoiceModal from '../components/Invoice';
import Pagination, { usePagination } from '../components/Pagination';
import { useToast } from '../components/Feedback';
import { PAYMENT_METHODS } from '../config';
import { formatDate, rupiah, statusClass, toISODate } from '../utils';

const newForm = () => ({
  id_pasien: '', id_dokter: '', id_treatment: '', id_product: '', qty_product: 1,
  tanggal_transaksi: toISODate(), status: 'Selesai', metode_bayar: 'Tunai',
});

export default function Transactions() {
  const toast = useToast();
  const [transactions, setTransactions] = useState([]);
  const [pasienList, setPasienList] = useState([]);
  const [dokterList, setDokterList] = useState([]);
  const [treatments, setTreatments] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(newForm());
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [tx, ps, dk, tr, pr] = await Promise.all([
        api.get('/transactions'), api.get('/users', { params: { role: 'pasien' } }), api.get('/users', { params: { role: 'dokter' } }),
        api.get('/treatments'), api.get('/products'),
      ]);
      setTransactions(tx.data); setPasienList(ps.data); setDokterList(dk.data); setTreatments(tr.data); setProducts(pr.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => { loadAll(); }, [loadAll]);

  // ---------- Ringkasan biaya (dihitung langsung saat form berubah) ----------
  const pasien = pasienList.find((p) => String(p.id_user) === String(form.id_pasien));
  const dokter = dokterList.find((d) => String(d.id_user) === String(form.id_dokter));
  const treatment = treatments.find((t) => String(t.id_treatment) === String(form.id_treatment));
  const product = products.find((p) => String(p.id_product) === String(form.id_product));
  const qty = Number(form.qty_product);
  const hargaTreatment = treatment ? Number(treatment.harga) : 0;
  const subProduk = product ? Number(product.harga) * (qty || 0) : 0;
  const total = hargaTreatment + subProduk;

  // ---------- Validasi qty vs stok ----------
  let qtyError = '';
  if (product) {
    if (!Number.isInteger(qty) || qty < 1) qtyError = 'Qty minimal 1';
    else if (qty > product.stok) qtyError = `Qty melebihi stok tersedia (${product.stok} pcs)`;
  }
  const canSubmit = form.id_pasien && form.id_dokter && form.id_treatment && !qtyError && !saving;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      const res = await api.post('/transactions', {
        ...form,
        id_product: form.id_product || null,
        qty_product: form.id_product ? qty : 0,
      });
      toast.success(`Transaksi ${res.data.transaction.kode_invoice} berhasil disimpan. Stok diperbarui otomatis.`);
      setLastSaved(res.data.transaction);
      setForm({ ...newForm(), id_dokter: form.id_dokter, tanggal_transaksi: form.tanggal_transaksi, metode_bayar: form.metode_bayar });
      loadAll();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (t, status) => {
    try {
      await api.put(`/transactions/${t.id_transaction}/status`, { status });
      toast.success(`Status ${t.kode_invoice} diubah menjadi ${status}.`);
      loadAll();
    } catch (err) {
      toast.error(errMsg(err));
      loadAll();
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) =>
      (!statusFilter || t.status === statusFilter) &&
      (!q || [t.kode_invoice, t.nama_pasien, t.nama_dokter, t.nama_treatment, t.nama_produk].some((v) => (v || '').toLowerCase().includes(q))));
  }, [transactions, search, statusFilter]);
  const { pageItems, resetPage, pagerProps } = usePagination(filtered, 8);
  useEffect(() => { resetPage(); }, [search, statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <div className="page-header">
        <div><h3 className="font-serif">Transaksi &amp; Invoice</h3><p>Catat kunjungan treatment, penjualan skincare, dan cetak struk pembayaran.</p></div>
      </div>

      <div className="row g-3 mb-4">
        {/* ===== FORM ===== */}
        <div className="col-lg-8">
          <form onSubmit={handleSubmit} className="card-clinic h-100">
            <div className="card-head"><h6><i className="bi bi-plus-circle me-2 text-rose" />Buat Transaksi Baru</h6></div>
            <div className="card-body-pad row g-3">
              <div className="col-md-6">
                <label className="form-label">Pasien</label>
                <select className="form-select" value={form.id_pasien} onChange={set('id_pasien')} required>
                  <option value="">-- Pilih Pasien --</option>
                  {pasienList.map((p) => <option key={p.id_user} value={p.id_user}>{p.nama_lengkap}</option>)}
                </select>
                {!loading && pasienList.length === 0 && <small className="text-danger">Belum ada pasien. <Link to="/users">Tambah pasien</Link></small>}
              </div>
              <div className="col-md-6">
                <label className="form-label">Dokter / Terapis</label>
                <select className="form-select" value={form.id_dokter} onChange={set('id_dokter')} required>
                  <option value="">-- Pilih Dokter --</option>
                  {dokterList.map((d) => <option key={d.id_user} value={d.id_user}>{d.nama_lengkap}</option>)}
                </select>
                {!loading && dokterList.length === 0 && <small className="text-danger">Belum ada dokter. <Link to="/users">Tambah dokter</Link></small>}
              </div>
              <div className="col-md-6">
                <label className="form-label">Paket Treatment</label>
                <select className="form-select" value={form.id_treatment} onChange={set('id_treatment')} required>
                  <option value="">-- Pilih Treatment --</option>
                  {treatments.map((t) => <option key={t.id_treatment} value={t.id_treatment}>{t.nama_treatment} — {rupiah(t.harga)}</option>)}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label">Tanggal Kunjungan</label>
                <input type="date" className="form-control" value={form.tanggal_transaksi} onChange={set('tanggal_transaksi')} required />
              </div>
              <div className="col-md-8">
                <label className="form-label">Beli Skincare <span className="text-muted fw-normal">(opsional)</span></label>
                <select className="form-select" value={form.id_product} onChange={(e) => setForm({ ...form, id_product: e.target.value, qty_product: 1 })}>
                  <option value="">-- Tidak beli produk --</option>
                  {products.map((p) => (
                    <option key={p.id_product} value={p.id_product} disabled={p.stok <= 0}>
                      {p.nama_produk} — {rupiah(p.harga)} ({p.stok <= 0 ? 'habis' : `stok ${p.stok}`})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label">Qty {product && <small className="text-muted fw-normal">(maks {product.stok})</small>}</label>
                <input type="number" min="1" max={product?.stok} className={`form-control ${qtyError ? 'is-invalid' : ''}`} disabled={!form.id_product} value={form.qty_product} onChange={set('qty_product')} />
                {qtyError && <div className="invalid-feedback">{qtyError}</div>}
              </div>
              <div className="col-md-6">
                <label className="form-label">Metode Pembayaran</label>
                <select className="form-select" value={form.metode_bayar} onChange={set('metode_bayar')}>
                  {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label">Status</label>
                <select className="form-select" value={form.status} onChange={set('status')}>
                  <option value="Selesai">Selesai (langsung dibayar)</option>
                  <option value="Reservasi">Reservasi (booking jadwal)</option>
                </select>
              </div>
            </div>
          </form>
        </div>

        {/* ===== RINGKASAN BIAYA ===== */}
        <div className="col-lg-4">
          <div className="card-clinic summary-panel">
            <div className="card-head"><h6><i className="bi bi-receipt me-2 text-rose" />Ringkasan Biaya</h6></div>
            <div className="card-body-pad">
              {lastSaved && (
                <div className="alert alert-success py-2 d-flex align-items-center justify-content-between gap-2">
                  <small><i className="bi bi-check-circle-fill me-1" /><strong>{lastSaved.kode_invoice}</strong> tersimpan</small>
                  <button className="btn btn-sm btn-clinic" onClick={() => setInvoice(lastSaved)}><i className="bi bi-printer me-1" />Struk</button>
                </div>
              )}
              <div className="summary-line"><span className="text-muted">Pasien</span><strong>{pasien?.nama_lengkap || '-'}</strong></div>
              <div className="summary-line"><span className="text-muted">Dokter</span><strong>{dokter?.nama_lengkap || '-'}</strong></div>
              <hr className="my-2" />
              <div className="summary-line">
                <span>{treatment ? treatment.nama_treatment : <span className="text-muted">Belum pilih treatment</span>}{treatment && <small>{treatment.kategori} · {treatment.durasi_menit} menit</small>}</span>
                <strong>{rupiah(hargaTreatment)}</strong>
              </div>
              {product && (
                <div className="summary-line">
                  <span>{product.nama_produk}<small>{qty || 0} × {rupiah(product.harga)}</small></span>
                  <strong>{rupiah(subProduk)}</strong>
                </div>
              )}
              {product && !qtyError && <div className="small text-muted">Sisa stok setelah transaksi: <strong>{form.status === 'Batal' ? product.stok : product.stok - qty} pcs</strong></div>}
              <div className="summary-total"><span className="fw-semibold">Total Bayar</span><strong>{rupiah(total)}</strong></div>
              <button type="button" className="btn btn-clinic w-100 mt-3 py-2" disabled={!canSubmit} onClick={handleSubmit}>
                {saving ? <><span className="spinner-border spinner-border-sm me-2" />Menyimpan...</> : <><i className="bi bi-check2-circle me-2" />Simpan Transaksi</>}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ===== DAFTAR TRANSAKSI ===== */}
      <div className="card-clinic">
        <div className="card-head"><h6><i className="bi bi-list-ul me-2 text-rose" />Riwayat Transaksi</h6><span className="chip st-rose">{filtered.length} data</span></div>
        <div className="filter-bar">
          <div className="input-icon grow">
            <i className="bi bi-search" />
            <input className="form-control" placeholder="Cari invoice, pasien, dokter, treatment..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="form-select fixed" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Semua Status</option><option>Selesai</option><option>Reservasi</option><option>Batal</option>
          </select>
        </div>
        <div className="table-responsive">
          <table className="table table-clean">
            <thead><tr><th>Invoice</th><th>Tanggal</th><th>Pasien</th><th>Dokter</th><th>Treatment &amp; Produk</th><th>Total</th><th style={{ minWidth: 140 }}>Status</th><th className="text-end">Struk</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan="8" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan="8"><div className="empty-state"><i className="bi bi-receipt" /><p className="mt-2 mb-0">Tidak ada transaksi.</p></div></td></tr>}
              {pageItems.map((t) => (
                <tr key={t.id_transaction}>
                  <td className="fw-semibold text-nowrap">{t.kode_invoice}</td>
                  <td className="text-nowrap">{formatDate(t.tanggal_transaksi)}</td>
                  <td>{t.nama_pasien}</td>
                  <td>{t.nama_dokter}</td>
                  <td>{t.nama_treatment}{t.nama_produk && <small className="d-block text-muted">+ {t.nama_produk} ({t.qty_product}x)</small>}</td>
                  <td className="fw-semibold text-nowrap">{rupiah(t.total_bayar)}</td>
                  <td>
                    <select className={`form-select form-select-sm chip-select ${statusClass(t.status)}`} style={{ borderRadius: 99, fontWeight: 600, border: 'none' }} value={t.status} onChange={(e) => updateStatus(t, e.target.value)}>
                      <option>Reservasi</option><option>Selesai</option><option>Batal</option>
                    </select>
                  </td>
                  <td className="text-end"><button className="btn btn-icon print" title="Cetak Struk / Invoice" onClick={() => setInvoice(t)}><i className="bi bi-printer" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination {...pagerProps} />
      </div>

      <InvoiceModal trx={invoice} onClose={() => setInvoice(null)} />
    </div>
  );
}
