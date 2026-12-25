import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import AvailabilityPicker from '../../components/AvailabilityPicker';
import EditTransactionModal from '../../components/EditTransactionModal';
import InvoiceModal from '../../components/Invoice';
import Pagination, { usePagination } from '../../components/Pagination';
import { useToast } from '../../components/Feedback';
import { PAYMENT_METHODS, PAYMENT_STATUS, STATUS_ALL, STATUS_ORDER_SHIP, STATUS_TREATMENT } from '../../config';
import { useShipping } from '../../shipping';
import { formatDate, isOrder, payClass, rupiah, statusClass, statusOptions, toISODate } from '../../utils';

const AMBIL = ['Ambil di klinik', 'Kirim ke alamat'];

// Status yang boleh dipilih saat MEMBUAT transaksi (urutan = default pertama)
const createStatuses = (f) => (f.jenis === 'treatment' ? ['Selesai', 'Reservasi'] : f.metode_ambil === 'Kirim ke alamat' ? ['Diproses', 'Dikirim', 'Selesai'] : ['Selesai', 'Diproses']);
const STATUS_LABEL = { Selesai: 'Selesai (langsung lunas)', Reservasi: 'Reservasi (booking jadwal)', Diproses: 'Diproses (pesanan baru)', Dikirim: 'Dikirim' };

const newForm = (jenis = 'treatment') => ({
  jenis, id_pasien: '', id_dokter: null, dokter_nama: '', jam_mulai: '', id_treatment: '', id_product: '', qty_product: 1,
  tanggal_transaksi: toISODate(), status: 'Selesai', status_bayar: 'Lunas', metode_bayar: 'Tunai', metode_ambil: 'Ambil di klinik', alamat_kirim: '', wilayah_kirim: '', catatan: '',
});

/** Pastikan status & status bayar saling cocok (status mengikuti jenis, Selesai = Lunas) */
function normalize(f) {
  const next = { ...f };
  const opts = createStatuses(next);
  if (!opts.includes(next.status)) next.status = opts[0];
  if (next.status === 'Selesai') next.status_bayar = 'Lunas';
  return next;
}

export default function Transactions() {
  const toast = useToast();
  const [transactions, setTransactions] = useState([]);
  const [pasienList, setPasienList] = useState([]);
  const [treatments, setTreatments] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(newForm());
  const [refreshKey, setRefreshKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('semua'); // semua | treatment | produk
  const [statusFilter, setStatusFilter] = useState('');
  const [payFilter, setPayFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [tx, ps, tr, pr] = await Promise.all([
        api.get('/transactions'), api.get('/users', { params: { role: 'pasien' } }), api.get('/treatments'), api.get('/products'),
      ]);
      setTransactions(tx.data); setPasienList(ps.data); setTreatments(tr.data); setProducts(pr.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => { loadAll(); }, [loadAll]);

  // ---------- Ringkasan biaya (dihitung langsung saat form berubah) ----------
  const isProduk = form.jenis === 'produk';
  const pasien = pasienList.find((p) => String(p.id_user) === String(form.id_pasien));
  const treatment = treatments.find((t) => String(t.id_treatment) === String(form.id_treatment));
  const product = products.find((p) => String(p.id_product) === String(form.id_product));
  const qty = Number(form.qty_product);
  const hargaTreatment = !isProduk && treatment ? Number(treatment.harga) : 0;
  const subProduk = product ? Number(product.harga) * (qty || 0) : 0;
  const zona = useShipping();
  const ongkir = isProduk && form.metode_ambil === 'Kirim ke alamat' ? Number(zona.find((z) => z.nama === form.wilayah_kirim)?.tarif || 0) : 0;
  const total = hargaTreatment + subProduk + ongkir;

  // ---------- Validasi ----------
  let qtyError = '';
  if (product) {
    if (!Number.isInteger(qty) || qty < 1) qtyError = 'Qty minimal 1';
    else if (qty > product.stok) qtyError = `Qty melebihi stok tersedia (${product.stok} pcs)`;
  }
  const kirim = isProduk && form.metode_ambil === 'Kirim ke alamat';
  const addressError = kirim && form.alamat_kirim.trim().length < 10;
  const canSubmit = form.id_pasien && !qtyError && !saving && (isProduk
    ? product && !addressError && (!kirim || ongkir > 0)
    : form.id_dokter && form.jam_mulai && form.id_treatment);

  const set = (patch) => setForm((f) => normalize({ ...f, ...patch }));
  const bind = (k) => ({ value: form[k], onChange: (e) => set({ [k]: e.target.value }) });
  const switchJenis = (jenis) => setForm((f) => normalize({ ...newForm(jenis), id_pasien: f.id_pasien, tanggal_transaksi: f.tanggal_transaksi, metode_bayar: f.metode_bayar, status: jenis === 'treatment' ? 'Selesai' : f.status }));
  const pickPasien = (id) => {
    const p = pasienList.find((x) => String(x.id_user) === String(id));
    set({ id_pasien: id, alamat_kirim: form.alamat_kirim || p?.alamat || '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      const res = await api.post('/transactions', {
        ...form, id_product: form.id_product || null, qty_product: form.id_product ? qty : 0,
      });
      toast.success(`Transaksi ${res.data.transaction.kode_invoice} berhasil disimpan.${isProduk ? ' Stok diperbarui.' : ' Jam dikunci & stok diperbarui.'}`);
      setLastSaved(res.data.transaction);
      setForm(normalize({ ...newForm(form.jenis), tanggal_transaksi: form.tanggal_transaksi, metode_bayar: form.metode_bayar }));
      setRefreshKey((k) => k + 1);
      loadAll();
    } catch (err) {
      toast.error(errMsg(err)); // termasuk pesan "jam bentrok"
      setForm((f) => ({ ...f, jam_mulai: '' }));
      setRefreshKey((k) => k + 1);
    } finally {
      setSaving(false);
    }
  };

  // ---------- Perubahan cepat di tabel ----------
  const refreshAfter = () => { loadAll(); setRefreshKey((k) => k + 1); };
  const updateStatus = async (t, status) => {
    try {
      await api.put(`/transactions/${t.id_transaction}/status`, { status });
      toast.success(`Status ${t.kode_invoice} diubah menjadi ${status}.${status === 'Selesai' && t.status_bayar !== 'Lunas' ? ' Pembayaran otomatis Lunas.' : ''}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      refreshAfter();
    }
  };
  const updatePayment = async (t, status_bayar) => {
    try {
      await api.put(`/transactions/${t.id_transaction}`, { status_bayar });
      toast.success(`Pembayaran ${t.kode_invoice}: ${status_bayar}.`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      refreshAfter();
    }
  };

  // ---------- Daftar: tab jenis + filter ----------
  const counts = useMemo(() => ({
    semua: transactions.length,
    treatment: transactions.filter((t) => !isOrder(t)).length,
    produk: transactions.filter(isOrder).length,
  }), [transactions]);
  const statusChoices = tab === 'treatment' ? STATUS_TREATMENT : tab === 'produk' ? STATUS_ORDER_SHIP : STATUS_ALL;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) =>
      (tab === 'semua' || (tab === 'produk') === isOrder(t)) &&
      (!statusFilter || t.status === statusFilter) &&
      (!payFilter || t.status_bayar === payFilter) &&
      (!q || [t.kode_invoice, t.nama_pasien, t.nama_dokter, t.nama_treatment, t.nama_produk].some((v) => (v || '').toLowerCase().includes(q))));
  }, [transactions, search, tab, statusFilter, payFilter]);
  const { pageItems, resetPage, pagerProps } = usePagination(filtered, 8);
  useEffect(() => { resetPage(); }, [search, tab, statusFilter, payFilter]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (statusFilter && !statusChoices.includes(statusFilter)) setStatusFilter(''); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <div className="page-header">
        <div><h3 className="font-serif">Transaksi &amp; Invoice</h3><p>Kelola booking treatment dan pesanan skincare. Status pesanan dan pembayaran dicatat terpisah.</p></div>
      </div>

      <div className="row g-3 mb-4">
        {/* ===== FORM ===== */}
        <div className="col-lg-8">
          <form onSubmit={handleSubmit} className="card-clinic h-100">
            <div className="card-head">
              <h6><i className="bi bi-plus-circle me-2 text-rose" />Buat Transaksi Baru</h6>
              <div className="nav-tabs-clinic">
                <button type="button" className={!isProduk ? 'active' : ''} onClick={() => switchJenis('treatment')}><i className="bi bi-stars me-1" />Treatment</button>
                <button type="button" className={isProduk ? 'active' : ''} onClick={() => switchJenis('produk')}><i className="bi bi-bag-heart me-1" />Pesanan Produk</button>
              </div>
            </div>
            <div className="card-body-pad row g-3">
              <div className={isProduk ? 'col-md-8' : 'col-md-6'}>
                <label className="form-label">Pasien</label>
                <select className="form-select" value={form.id_pasien} onChange={(e) => pickPasien(e.target.value)} required>
                  <option value="">-- Pilih Pasien --</option>
                  {pasienList.map((p) => <option key={p.id_user} value={p.id_user}>{p.nama_lengkap}</option>)}
                </select>
                {!loading && pasienList.length === 0 && <small className="text-danger">Belum ada pasien. <Link to="/admin/users">Tambah pasien</Link></small>}
              </div>

              {!isProduk ? <>
                <div className="col-md-6">
                  <label className="form-label">Paket Treatment</label>
                  <select className="form-select" value={form.id_treatment} onChange={(e) => set({ id_treatment: e.target.value, jam_mulai: '' })} required>
                    <option value="">-- Pilih Treatment --</option>
                    {treatments.map((t) => <option key={t.id_treatment} value={t.id_treatment}>{t.nama_treatment} — {rupiah(t.harga)} ({t.durasi_menit} mnt)</option>)}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Tanggal Kunjungan</label>
                  <input type="date" className="form-control" value={form.tanggal_transaksi} onChange={(e) => set({ tanggal_transaksi: e.target.value, jam_mulai: '' })} required />
                </div>
                <div className="col-12">
                  <label className="form-label">Dokter &amp; Jam</label>
                  <AvailabilityPicker endpoint="/admin/availability" treatmentId={form.id_treatment} date={form.tanggal_transaksi}
                    value={{ dokterId: form.id_dokter, jam: form.jam_mulai }} refreshKey={refreshKey}
                    onChange={({ dokterId, jam, dokter }) => set({ id_dokter: dokterId, jam_mulai: jam, dokter_nama: dokter?.nama_lengkap || '' })} />
                </div>
              </> : (
                <div className="col-md-4">
                  <label className="form-label">Tanggal Pesanan</label>
                  <input type="date" className="form-control" value={form.tanggal_transaksi} onChange={(e) => set({ tanggal_transaksi: e.target.value })} required />
                </div>
              )}

              <div className="col-md-8">
                <label className="form-label">{isProduk ? 'Produk Skincare' : 'Beli Skincare'} {!isProduk && <span className="text-muted fw-normal">(opsional)</span>}</label>
                <select className="form-select" value={form.id_product} onChange={(e) => set({ id_product: e.target.value, qty_product: 1 })} required={isProduk}>
                  <option value="">{isProduk ? '-- Pilih Produk --' : '-- Tidak beli produk --'}</option>
                  {products.map((p) => (
                    <option key={p.id_product} value={p.id_product} disabled={p.stok <= 0}>
                      {p.nama_produk} — {rupiah(p.harga)} ({p.stok <= 0 ? 'habis' : `stok ${p.stok}`})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label">Qty {product && <small className="text-muted fw-normal">(maks {product.stok})</small>}</label>
                <input type="number" min="1" max={product?.stok} className={`form-control ${qtyError ? 'is-invalid' : ''}`} disabled={!form.id_product} {...bind('qty_product')} />
                {qtyError && <div className="invalid-feedback">{qtyError}</div>}
              </div>

              {isProduk && <>
                <div className="col-md-4">
                  <label className="form-label">Pengambilan</label>
                  <select className="form-select" {...bind('metode_ambil')}>{AMBIL.map((a) => <option key={a}>{a}</option>)}</select>
                </div>
                <div className="col-md-8">
                  <label className="form-label">Alamat Pengiriman</label>
                  <input className={`form-control ${addressError ? 'is-invalid' : ''}`} disabled={!kirim} {...bind('alamat_kirim')} placeholder={kirim ? 'Jalan, nomor, kecamatan, kota, kode pos' : 'Tidak perlu (ambil di klinik)'} />
                  {addressError && <div className="invalid-feedback">Alamat pengiriman wajib diisi lengkap.</div>}
                </div>
                {kirim && <div className="col-12">
                  <label className="form-label">Wilayah Pengiriman</label>
                  <select className="form-select" {...bind('wilayah_kirim')}>
                    <option value="">-- Pilih wilayah --</option>
                    {zona.map((z) => <option key={z.nama} value={z.nama}>{z.nama} — {rupiah(z.tarif)}</option>)}
                  </select>
                </div>}
              </>}

              <div className="col-md-4">
                <label className="form-label">Metode Pembayaran</label>
                <select className="form-select" {...bind('metode_bayar')}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
              </div>
              <div className="col-md-4">
                <label className="form-label">Status Pembayaran</label>
                <select className="form-select" {...bind('status_bayar')} disabled={form.status === 'Selesai'}>{PAYMENT_STATUS.map((s) => <option key={s}>{s}</option>)}</select>
              </div>
              <div className="col-md-4">
                <label className="form-label">Status {isProduk ? 'Pesanan' : 'Booking'}</label>
                <select className="form-select" {...bind('status')}>{createStatuses(form).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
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
              {!isProduk ? <>
                <div className="summary-line"><span className="text-muted">Dokter</span><strong className="text-end">{form.dokter_nama || '-'}</strong></div>
                <div className="summary-line"><span className="text-muted">Jadwal</span><strong>{form.jam_mulai ? `${formatDate(form.tanggal_transaksi)}, ${form.jam_mulai}` : '-'}</strong></div>
              </> : (
                <div className="summary-line"><span className="text-muted">Pengambilan</span><strong className="text-end">{form.metode_ambil}</strong></div>
              )}
              <div className="summary-line"><span className="text-muted">Pembayaran</span><strong>{form.metode_bayar} · {form.status_bayar}</strong></div>
              <hr className="my-2" />
              {!isProduk && (
                <div className="summary-line">
                  <span>{treatment ? treatment.nama_treatment : <span className="text-muted">Belum pilih treatment</span>}{treatment && <small>{treatment.kategori} · {treatment.durasi_menit} menit</small>}</span>
                  <strong>{rupiah(hargaTreatment)}</strong>
                </div>
              )}
              {product ? (
                <div className="summary-line">
                  <span>{product.nama_produk}<small>{qty || 0} × {rupiah(product.harga)}</small></span>
                  <strong>{rupiah(subProduk)}</strong>
                </div>
              ) : isProduk && <div className="summary-line"><span className="text-muted">Belum pilih produk</span><strong>{rupiah(0)}</strong></div>}
              {product && !qtyError && <div className="small text-muted">Sisa stok setelah transaksi: <strong>{product.stok - qty} pcs</strong></div>}
              {kirim && <div className="summary-line"><span>Ongkos kirim</span><strong>{ongkir ? rupiah(ongkir) : 'Pilih wilayah'}</strong></div>}
              <div className="summary-total"><span className="fw-semibold">Total Bayar</span><strong>{rupiah(total)}</strong></div>
              <button type="button" className="btn btn-clinic w-100 mt-3 py-2" disabled={!canSubmit} onClick={handleSubmit}>
                {saving ? <><span className="spinner-border spinner-border-sm me-2" />Menyimpan...</> : <><i className="bi bi-check2-circle me-2" />Simpan Transaksi</>}
              </button>
              {!canSubmit && !saving && <div className="small text-muted text-center mt-2">{isProduk ? 'Lengkapi pasien, produk' + (kirim ? ', dan alamat.' : '.') : 'Lengkapi pasien, treatment, dokter, dan jam.'}</div>}
            </div>
          </div>
        </div>
      </div>

      {/* ===== DAFTAR TRANSAKSI ===== */}
      <div className="card-clinic">
        <div className="card-head">
          <h6><i className="bi bi-list-ul me-2 text-rose" />Riwayat Transaksi</h6>
          <div className="nav-tabs-clinic">
            <button className={tab === 'semua' ? 'active' : ''} onClick={() => setTab('semua')}>Semua ({counts.semua})</button>
            <button className={tab === 'treatment' ? 'active' : ''} onClick={() => setTab('treatment')}>Booking Treatment ({counts.treatment})</button>
            <button className={tab === 'produk' ? 'active' : ''} onClick={() => setTab('produk')}>Pesanan Produk ({counts.produk})</button>
          </div>
        </div>
        <div className="filter-bar">
          <div className="input-icon grow">
            <i className="bi bi-search" />
            <input className="form-control" placeholder="Cari invoice, pasien, dokter, treatment..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="form-select fixed" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Semua Status</option>{statusChoices.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="form-select fixed" value={payFilter} onChange={(e) => setPayFilter(e.target.value)}>
            <option value="">Semua Pembayaran</option>{PAYMENT_STATUS.map((s) => <option key={s}>{s}</option>)}
          </select>
          <span className="chip st-rose align-self-center">{filtered.length} data</span>
        </div>
        <div className="table-responsive">
          <table className="table table-clean table-compact table-sticky-end">
            <thead><tr><th>Invoice</th><th>Jadwal / Tanggal</th><th>Pasien</th><th>Treatment &amp; Produk</th><th>Total</th><th style={{ minWidth: 125 }}>Pembayaran</th><th style={{ minWidth: 115 }}>Status</th><th className="text-end">Aksi</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan="8" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan="8"><div className="empty-state"><i className="bi bi-receipt" /><p className="mt-2 mb-0">Tidak ada transaksi.</p></div></td></tr>}
              {pageItems.map((t) => {
                const order = isOrder(t);
                return (
                  <tr key={t.id_transaction}>
                    <td className="fw-semibold text-nowrap">{t.kode_invoice}
                      <small className="d-block">
                        <span className={`chip ${order ? 'st-gold' : 'st-rose'}`}>{order ? 'Pesanan Produk' : 'Treatment'}</span>
                        {t.sumber === 'online' && <span className="chip st-muted ms-1">Online</span>}
                      </small>
                    </td>
                    <td className="text-nowrap">{formatDate(t.tanggal_transaksi)}{t.jam_mulai && <small className="d-block text-muted">{t.jam_mulai} – {t.jam_selesai} · {t.nama_dokter}</small>}</td>
                    <td>{t.nama_pasien}{t.akun_tamu ? <span className="chip st-muted ms-1">Tamu</span> : null}
                      {t.hp_pasien && <small className="d-block text-muted"><i className="bi bi-telephone me-1" />{t.hp_pasien}</small>}
                      {t.alamat_kirim && <small className="d-block text-muted"><i className="bi bi-truck me-1" />{t.alamat_kirim}</small>}
                      {order && t.metode_ambil && !t.alamat_kirim && <small className="d-block text-muted"><i className="bi bi-shop me-1" />{t.metode_ambil}</small>}</td>
                    <td>{order ? <span className="text-muted">—</span> : t.nama_treatment}{t.nama_produk && <small className={`d-block ${order ? '' : 'text-muted'}`}>{order ? '' : '+ '}{t.nama_produk} ({t.qty_product}x)</small>}</td>
                    <td className="fw-semibold text-nowrap">{rupiah(t.total_bayar)}</td>
                    <td>
                      <select className={`form-select form-select-sm chip-select ${payClass(t.status_bayar)}`} style={{ borderRadius: 99, fontWeight: 600, border: 'none' }}
                        value={t.status_bayar} disabled={t.status === 'Batal' || t.status === 'Selesai'} title={t.status === 'Selesai' ? 'Transaksi selesai otomatis Lunas' : ''}
                        onChange={(e) => updatePayment(t, e.target.value)}>
                        {PAYMENT_STATUS.map((s) => <option key={s}>{s}</option>)}
                      </select>
                      <small className="d-block text-muted ms-2 mt-1">{t.metode_bayar}</small>
                    </td>
                    <td>
                      <select className={`form-select form-select-sm chip-select ${statusClass(t.status)}`} style={{ borderRadius: 99, fontWeight: 600, border: 'none' }} value={t.status} onChange={(e) => updateStatus(t, e.target.value)}>
                        {statusOptions(t).map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-icon edit me-1" title="Update pesanan" onClick={() => setEditing(t)}><i className="bi bi-pencil-square" /></button>
                      <button className="btn btn-icon print" title="Cetak Struk / Invoice" onClick={() => setInvoice(t)}><i className="bi bi-printer" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination {...pagerProps} />
      </div>

      <InvoiceModal trx={invoice} onClose={() => setInvoice(null)} />
      {editing && <EditTransactionModal key={editing.id_transaction} trx={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refreshAfter(); }} />}
    </div>
  );
}
