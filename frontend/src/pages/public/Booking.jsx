import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import AvailabilityPicker from '../../components/AvailabilityPicker';
import ContactFields from '../../components/ContactFields';
import OrderSuccess from '../../components/OrderSuccess';
import PotonganBox from '../../components/PotonganBox';
import PaymentPicker from '../../components/PaymentPicker';
import { LoadingBlock } from '../../components/Cards';
import { Photo } from '../../components/Foto';
import { useToast } from '../../components/Feedback';
import { getUser } from '../../auth';
import { usePaymentConfig } from '../../payment';
import { formatDate, rupiah, toISODate } from '../../utils';

const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toISODate(d); };

/** Booking online (wajib login): treatment → tanggal → dokter & jam kosong → data diri → konfirmasi */
export default function Booking() {
  const toast = useToast();
  const user = getUser();
  const loggedPatient = user?.role === 'pasien';
  const [params] = useSearchParams();
  const [treatments, setTreatments] = useState(null);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({
    treatmentId: params.get('treatment') || '', tanggal: '', dokterId: null, dokter: null, jam: '',
    produkId: params.get('produk') || '', qty: 1, catatan: '', metode: 'Kasir',
  });
  const [gantiTreatment, setGantiTreatment] = useState(!params.get('treatment'));
  const payCfg = usePaymentConfig();
  useEffect(() => { if (payCfg?.online) setForm((f) => ({ ...f, metode: 'Online' })); }, [payCfg]); // bayar online jadi pilihan awal
  const [contact, setContact] = useState({ nama: '', hp: '', email: '', alamat: '' });
  const [potongan, setPotongan] = useState({ kode: '', pakaiPoin: false, diskon: 0 });
  const [refreshKey, setRefreshKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    Promise.all([api.get('/public/treatments'), api.get('/public/products')])
      .then(([t, p]) => { setTreatments(t.data); setProducts(p.data); })
      .catch((err) => { toast.error(errMsg(err)); setTreatments([]); });
  }, [toast]);

  // pasien yang sudah login: isi data diri otomatis
  useEffect(() => {
    if (!loggedPatient) return;
    api.get('/patient/profile').then((r) => setContact((c) => ({ ...c, nama: r.data.nama_lengkap, hp: r.data.no_hp || '', alamat: r.data.alamat || '' }))).catch(() => {});
  }, [loggedPatient]);

  const treatment = useMemo(() => (treatments || []).find((t) => String(t.id_treatment) === String(form.treatmentId)), [treatments, form.treatmentId]);
  const product = products.find((p) => String(p.id_product) === String(form.produkId));
  const grouped = useMemo(() => {
    const g = {};
    (treatments || []).forEach((t) => { (g[t.kategori] = g[t.kategori] || []).push(t); });
    return g;
  }, [treatments]);

  const qty = Number(form.qty);
  let qtyError = '';
  if (product) {
    if (!Number.isInteger(qty) || qty < 1) qtyError = 'Qty minimal 1';
    else if (qty > product.stok) qtyError = `Qty melebihi stok (${product.stok} pcs)`;
  }
  const subtotal = (treatment ? Number(treatment.harga) : 0) + (product && !qtyError ? Number(product.harga) * qty : 0);
  const total = subtotal - potongan.diskon;
  const canSubmit = treatment && form.tanggal && form.dokterId && form.jam && contact.nama && contact.hp && !qtyError && !saving;

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setC = (patch) => setContact((c) => ({ ...c, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      const res = await api.post('/public/bookings', {
        id_treatment: form.treatmentId, id_dokter: form.dokterId, tanggal: form.tanggal, jam_mulai: form.jam,
        id_product: product ? product.id_product : null, qty_product: product ? qty : 0, catatan: form.catatan, metode_bayar: form.metode, kode_voucher: potongan.kode, pakai_poin: potongan.pakaiPoin,
        nama_kontak: contact.nama, hp_kontak: contact.hp, email_kontak: loggedPatient ? '' : contact.email, alamat_kontak: contact.alamat,
      });
      setDone(res.data);
      toast.success('Booking berhasil dibuat!');
      window.scrollTo(0, 0);
    } catch (err) {
      toast.error(errMsg(err));
      set({ jam: '' });              // jam mungkin baru saja diambil orang lain -> muat ulang jam kosong
      setRefreshKey((k) => k + 1);
    } finally {
      setSaving(false);
    }
  };

  if (!treatments) return <div className="pub-container py-5"><LoadingBlock /></div>;
  if (done) return <OrderSuccess trx={done.transaction} guest={done.tamu} autoPay />;

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / Booking</div>
          <h1 className="font-serif">Booking Online</h1>
          <p className="text-muted mb-0">
            Halo, {user?.nama_lengkap}. Pilih treatment, tanggal, dan jam yang masih kosong.
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="pub-container py-4 booking-flow">
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="card-clinic card-body-pad mb-3">
              <div className="step-title justify-content-between flex-wrap gap-2 w-100">
                <span className="d-flex align-items-center gap-2"><span className="n">1</span>Treatment Dipilih</span>
                {treatment && !gantiTreatment && (
                  <div className="d-flex gap-2">
                    <Link to={`/treatment/${treatment.id_treatment}`} target="_blank" className="btn btn-ghost btn-sm">
                      <i className="bi bi-box-arrow-up-right me-1" />Detail
                    </Link>
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => setGantiTreatment(true)}>
                      <i className="bi bi-arrow-repeat me-1" />Ganti
                    </button>
                  </div>
                )}
              </div>

              {treatment && !gantiTreatment ? (
                <div className="booking-item-card">
                  <Photo jenis="treatment" id={treatment.id_treatment} kategori={treatment.kategori} alt={treatment.nama_treatment} className="booking-thumb" />
                  <div className="flex-grow-1 min-w-0">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                      <span className="chip st-rose">{treatment.kategori}</span>
                      <span className="small text-muted"><i className="bi bi-clock me-1" />{treatment.durasi_menit} menit</span>
                    </div>
                    <div className="fw-semibold fs-6 lh-sm">{treatment.nama_treatment}</div>
                  </div>
                  <div className="text-sm-end flex-shrink-0">
                    <div className="small text-muted">Harga</div>
                    <div className="price fs-5 lh-sm">{rupiah(treatment.harga)}</div>
                  </div>
                </div>
              ) : (
                <div>
                  <select
                    className="form-select"
                    value={form.treatmentId}
                    onChange={(e) => {
                      const val = e.target.value;
                      set({ treatmentId: val, dokterId: null, dokter: null, jam: '' });
                      if (val) setGantiTreatment(false);
                    }}
                    required
                  >
                    <option value="">-- Pilih treatment --</option>
                    {Object.entries(grouped).map(([kat, list]) => (
                      <optgroup key={kat} label={kat}>
                        {list.map((t) => <option key={t.id_treatment} value={t.id_treatment}>{t.nama_treatment} — {rupiah(t.harga)} ({t.durasi_menit} menit)</option>)}
                      </optgroup>
                    ))}
                  </select>
                  {treatment && (
                    <div className="mt-2 d-flex justify-content-end gap-2">
                      <Link to={`/treatment/${treatment.id_treatment}`} target="_blank" className="btn btn-ghost btn-sm">
                        <i className="bi bi-box-arrow-up-right me-1" />Detail
                      </Link>
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => setGantiTreatment(false)}>Batal</button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="card-clinic card-body-pad mb-3">
              <div className="step-title"><span className="n">2</span>Pilih Tanggal, Dokter &amp; Jam</div>
              <div className="row g-3 mb-3">
                <div className="col-md-5">
                  <label className="form-label">Tanggal Kunjungan</label>
                  <input type="date" className="form-control" min={toISODate()} max={addDays(60)} value={form.tanggal}
                    onChange={(e) => set({ tanggal: e.target.value, jam: '' })} required />
                </div>
              </div>
              <AvailabilityPicker endpoint="/public/availability" treatmentId={form.treatmentId} date={form.tanggal}
                value={{ dokterId: form.dokterId, jam: form.jam }} refreshKey={refreshKey}
                onChange={({ dokterId, jam, dokter }) => set({ dokterId, jam, dokter })} />
            </div>

            <div className="card-clinic card-body-pad mb-3">
              <div className="step-title"><span className="n">3</span>Data Diri</div>
              <ContactFields form={contact} set={setC} showEmail={!loggedPatient} />
              {!loggedPatient && <div className="small text-muted mt-3"><i className="bi bi-info-circle me-1" />Sudah punya akun? <Link to="/masuk?next=/booking">Masuk</Link> agar data terisi otomatis dan riwayat tersimpan.</div>}
            </div>

            <div className="card-clinic card-body-pad mb-3">
              <div className="step-title"><span className="n">4</span>Tambah Skincare <span className="text-muted fw-normal small">(opsional)</span></div>
              <div className="row g-3">
                <div className="col-md-8">
                  <select className="form-select" value={form.produkId} onChange={(e) => set({ produkId: e.target.value, qty: 1 })}>
                    <option value="">-- Tidak menambah produk --</option>
                    {products.map((p) => <option key={p.id_product} value={p.id_product} disabled={p.stok <= 0}>{p.nama_produk} — {rupiah(p.harga)} {p.stok <= 0 ? '(habis)' : `(stok ${p.stok})`}</option>)}
                  </select>
                </div>
                <div className="col-md-4">
                  <input type="number" min="1" max={product?.stok} className={`form-control ${qtyError ? 'is-invalid' : ''}`} disabled={!product} value={form.qty} onChange={(e) => set({ qty: e.target.value })} placeholder="Qty" />
                  {qtyError && <div className="invalid-feedback">{qtyError}</div>}
                </div>
              </div>
              {product && (
                <div className="booking-item-card mt-3">
                  <Photo jenis="produk" id={product.id_product} kategori={product.kategori || 'Lainnya'} alt={product.nama_produk} className="booking-thumb produk" />
                  <div className="flex-grow-1 min-w-0">
                    <div className="fw-semibold lh-sm">{product.nama_produk}</div>
                    <div className="small text-muted">Stok {product.stok} · Diambil di klinik saat kunjungan</div>
                  </div>
                  <strong className="price text-nowrap">{rupiah(product.harga * (qtyError ? 0 : qty))}</strong>
                </div>
              )}
            </div>

            <PotonganBox subtotal={subtotal} onChange={setPotongan} />

            <div className="card-clinic card-body-pad mb-3">
              <div className="step-title"><span className="n">5</span>Metode Pembayaran</div>
              <PaymentPicker value={form.metode} onChange={(metode) => set({ metode })} options={['Online', 'Kasir']} disabled={payCfg && !payCfg.online ? { Online: 'Belum diaktifkan oleh klinik' } : {}} />
              <div className="small text-muted mt-2">
                <i className="bi bi-info-circle me-1" />
                {form.metode === 'Online'
                  ? 'Setelah booking berhasil, tombol "Bayar Sekarang" akan muncul (QRIS, Virtual Account, e-wallet, kartu). Jadwal sudah terkunci meski Anda membayar nanti.'
                  : 'Bayar di kasir klinik saat kunjungan (tunai, debit, atau QRIS). Tidak ada biaya di muka.'}
              </div>
            </div>

            <div className="card-clinic card-body-pad">
              <div className="step-title"><span className="n">6</span>Catatan <span className="text-muted fw-normal small">(opsional)</span></div>
              <textarea className="form-control" rows="2" maxLength={255} placeholder="cth: kulit sensitif, alergi tertentu, keluhan utama..." value={form.catatan} onChange={(e) => set({ catatan: e.target.value })} />
            </div>
          </div>

          <div className="col-lg-4">
            <div className="detail-price-card booking-summary-card sticky-card">
              <div className="booking-summary-head">
                <i className="bi bi-receipt" />
                <span>Ringkasan Booking</span>
              </div>
              <div className="booking-summary-body">
                <div className="booking-summary-row"><span>Atas nama</span><strong>{contact.nama || '-'}</strong></div>
                <div className="booking-summary-row"><span>Treatment</span><strong>{treatment?.nama_treatment || '-'}</strong></div>
                <div className="booking-summary-row"><span>Tanggal</span><strong>{form.tanggal ? formatDate(form.tanggal, true) : '-'}</strong></div>
                <div className="booking-summary-row"><span>Jam</span><strong>{form.jam || '-'}</strong></div>
                <div className="booking-summary-row"><span>Dokter</span><strong>{form.dokter?.nama_lengkap || '-'}</strong></div>

                <hr className="my-2" />

                <div className="booking-summary-row"><span>Harga treatment</span><strong>{rupiah(treatment?.harga || 0)}</strong></div>
                {product && !qtyError && (
                  <div className="booking-summary-row">
                    <span>{product.nama_produk} ({qty}×)</span>
                    <strong>{rupiah(product.harga * qty)}</strong>
                  </div>
                )}
                {potongan.diskon > 0 && (
                  <div className="booking-summary-row text-success">
                    <span className="text-success">Potongan</span>
                    <strong>- {rupiah(potongan.diskon)}</strong>
                  </div>
                )}

                <div className="booking-summary-total">
                  <span className="fw-semibold">Total Bayar</span>
                  <strong>{rupiah(total)}</strong>
                </div>

                <div className="booking-pay-box">
                  <span className="text-muted">Pembayaran</span>
                  <span className="chip st-rose">
                    <i className={`bi ${form.metode === 'Online' ? 'bi-phone' : 'bi-shop'}`} />
                    {form.metode === 'Online' ? 'Bayar Online' : 'Kasir Klinik'}
                  </span>
                </div>
                <div className="small text-muted mt-2 text-center">
                  {form.metode === 'Online'
                    ? 'QRIS, VA, e-wallet, atau kartu setelah konfirmasi.'
                    : 'Tunai, debit, atau QRIS saat datang.'}
                </div>

                <button className="btn btn-clinic w-100 py-2 mt-3 fw-semibold" disabled={!canSubmit}>
                  {saving ? <><span className="spinner-border spinner-border-sm me-2" />Memproses...</> : <><i className="bi bi-check2-circle me-2" />{form.metode === 'Online' ? 'Konfirmasi & Bayar' : 'Konfirmasi Booking'}</>}
                </button>
                {!canSubmit && !saving && <div className="small text-muted mt-2 text-center">Lengkapi treatment, tanggal, dokter, jam, dan data diri.</div>}
              </div>
            </div>
          </div>
        </div>
      </form>
    </>
  );
}
