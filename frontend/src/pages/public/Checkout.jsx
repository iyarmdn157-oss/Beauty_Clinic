import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { Photo } from '../../components/Foto';
import ContactFields from '../../components/ContactFields';
import OrderSuccess from '../../components/OrderSuccess';
import PotonganBox from '../../components/PotonganBox';
import PaymentPicker from '../../components/PaymentPicker';
import { LoadingBlock } from '../../components/Cards';
import { useToast } from '../../components/Feedback';
import { getUser } from '../../auth';
import { PAYMENT_OPTIONS } from '../../config';
import { usePaymentConfig } from '../../payment';
import { useShipping } from '../../shipping';
import { rupiah, stokInfo } from '../../utils';

/** Pesan skincare langsung (wajib login, tanpa harus booking treatment) — ala toko online */
export default function Checkout() {
  const toast = useToast();
  const loggedPatient = getUser()?.role === 'pasien';
  const [params] = useSearchParams();
  const [products, setProducts] = useState(null);
  const [produkId, setProdukId] = useState(params.get('produk') || '');
  const [qty, setQty] = useState(1);
  const [ambil, setAmbil] = useState('Kirim');
  const [metode, setMetode] = useState('');
  const [wilayah, setWilayah] = useState('');
  const zona = useShipping();
  const payCfg = usePaymentConfig();
  const [catatan, setCatatan] = useState('');
  const [potongan, setPotongan] = useState({ kode: '', pakaiPoin: false, diskon: 0 });
  const [contact, setContact] = useState({ nama: '', hp: '', email: '', alamat: '' });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    api.get('/public/products').then((r) => setProducts(r.data)).catch((err) => { toast.error(errMsg(err)); setProducts([]); });
  }, [toast]);
  useEffect(() => {
    if (!loggedPatient) return;
    api.get('/patient/profile').then((r) => setContact((c) => ({ ...c, nama: r.data.nama_lengkap, hp: r.data.no_hp || '', alamat: r.data.alamat || '' }))).catch(() => {});
  }, [loggedPatient]);

  if (!products) return <div className="pub-container py-5"><LoadingBlock /></div>;
  if (done) return <OrderSuccess trx={done.transaction} guest={done.tamu} autoPay />;

  const product = products.find((p) => String(p.id_product) === String(produkId));
  const n = Number(qty);
  let qtyError = '';
  if (product) {
    if (!Number.isInteger(n) || n < 1) qtyError = 'Qty minimal 1';
    else if (n > product.stok) qtyError = `Qty melebihi stok (${product.stok} pcs)`;
  }
  const subtotal = product && !qtyError ? Number(product.harga) * n : 0;
  const ongkir = ambil === 'Kirim' ? Number(zona.find((z) => z.nama === wilayah)?.tarif || 0) : 0;
  const total = subtotal - potongan.diskon + ongkir;
  const onlineOff = payCfg && !payCfg.online;
  const metodeOptions = ambil === 'Kirim' ? (onlineOff ? ['Online', 'Transfer'] : ['Online']) : ['Online', 'Kasir'];
  const tersedia = metodeOptions.filter((m) => !(m === 'Online' && (onlineOff || !payCfg)));
  const metodeAktif = tersedia.includes(metode) ? metode : tersedia[0]; // otomatis memilih opsi pertama yang tersedia
  const changeAmbil = (v) => setAmbil(v);
  const addressOk = ambil === 'Ambil' || contact.alamat.trim().length >= 10;
  const canSubmit = product && !qtyError && contact.nama && contact.hp && addressOk && (ambil === 'Ambil' || ongkir > 0) && metodeAktif && !saving;
  const setC = (patch) => setContact((c) => ({ ...c, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      const res = await api.post('/public/orders', {
        id_product: product.id_product, qty_product: n, metode_ambil: ambil, wilayah_kirim: ambil === 'Kirim' ? wilayah : '', metode_bayar: metodeAktif, catatan, kode_voucher: potongan.kode, pakai_poin: potongan.pakaiPoin,
        nama_kontak: contact.nama, hp_kontak: contact.hp, email_kontak: loggedPatient ? '' : contact.email, alamat_kontak: contact.alamat,
      });
      setDone(res.data);
      toast.success('Pesanan berhasil dibuat!');
      window.scrollTo(0, 0);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / <Link to="/skincare">Skincare</Link> / Pesan</div>
          <h1 className="font-serif">Pesan Skincare</h1>
          <p className="text-muted mb-0">Data diri Anda terisi otomatis. Periksa data diri, lalu pilih ambil di klinik atau kirim ke alamat.</p>
        </div>
      </div>

      <form onSubmit={submit} className="pub-container py-4">
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="card-clinic card-body-pad mb-3">
              <div className="step-title"><span className="n">1</span>Produk</div>
              <div className="row g-3 align-items-end">
                <div className="col-md-8">
                  <select className="form-select" value={produkId} onChange={(e) => { setProdukId(e.target.value); setQty(1); }} required>
                    <option value="">-- Pilih produk --</option>
                    {products.map((p) => <option key={p.id_product} value={p.id_product} disabled={p.stok <= 0}>{p.nama_produk} — {rupiah(p.harga)} {p.stok <= 0 ? '(habis)' : ''}</option>)}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Jumlah {product && <small className="text-muted fw-normal">(stok {product.stok})</small>}</label>
                  <input type="number" min="1" max={product?.stok} className={`form-control ${qtyError ? 'is-invalid' : ''}`} disabled={!product} value={qty} onChange={(e) => setQty(e.target.value)} />
                  {qtyError && <div className="invalid-feedback">{qtyError}</div>}
                </div>
              </div>
              {product && (
                <div className="booking-item-card mt-3">
                  <Photo jenis="produk" id={product.id_product} kategori={product.kategori || 'Lainnya'} alt={product.nama_produk} className="booking-thumb produk" />
                  <div className="flex-grow-1 min-w-0">
                    <div className="fw-semibold lh-sm">{product.nama_produk}</div>
                    <small className="text-muted">{product.kategori}</small>
                  </div>
                  <span className={`chip ${stokInfo(product.stok).cls}`}>{stokInfo(product.stok).text}</span>
                </div>
              )}
            </div>

            <div className="card-clinic card-body-pad mb-3">
              <div className="step-title"><span className="n">2</span>Data Diri &amp; Alamat</div>
              <ContactFields form={contact} set={setC} showEmail={!loggedPatient}
                addressLabel={ambil === 'Kirim' ? 'Alamat Pengiriman' : 'Alamat'} addressRequired={ambil === 'Kirim'}
                addressHint={ambil === 'Kirim' ? 'Tulis lengkap: jalan, nomor, kecamatan, kota, dan kode pos.' : undefined} />
            </div>

            <div className="card-clinic card-body-pad mb-3">
              <div className="step-title"><span className="n">3</span>Pengambilan</div>
              <div className="row g-2">
                <div className="col-md-6">
                  <label className={`doc-pick ${ambil === 'Kirim' ? 'selected' : ''}`} style={{ cursor: 'pointer' }}>
                    <input type="radio" className="form-check-input mt-0" checked={ambil === 'Kirim'} onChange={() => changeAmbil('Kirim')} />
                    <span><strong className="d-block">Kirim ke alamat</strong><small className="text-muted">Ongkir sesuai wilayah</small></span>
                  </label>
                </div>
                <div className="col-md-6">
                  <label className={`doc-pick ${ambil === 'Ambil' ? 'selected' : ''}`} style={{ cursor: 'pointer' }}>
                    <input type="radio" className="form-check-input mt-0" checked={ambil === 'Ambil'} onChange={() => changeAmbil('Ambil')} />
                    <span><strong className="d-block">Ambil di klinik</strong><small className="text-muted">Gratis, bisa bayar online atau di kasir</small></span>
                  </label>
                </div>
              </div>
              {ambil === 'Kirim' && <div className="mt-3"><label className="form-label">Wilayah Pengiriman</label>
                <select className="form-select" value={wilayah} onChange={(e) => setWilayah(e.target.value)} required>
                  <option value="">-- Pilih wilayah --</option>
                  {zona.map((z) => <option key={z.nama} value={z.nama}>{z.nama} — {rupiah(z.tarif)}</option>)}
                </select></div>}
              <div className="mt-3"><label className="form-label">Catatan <span className="text-muted fw-normal">(opsional)</span></label>
                <input className="form-control" maxLength={255} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="cth: tolong dibungkus rapi" /></div>
            </div>

            <PotonganBox subtotal={subtotal} onChange={setPotongan} />

            <div className="card-clinic card-body-pad mb-3">
              <div className="step-title"><span className="n">4</span>Metode Pembayaran</div>
              <PaymentPicker value={metodeAktif} onChange={setMetode} options={metodeOptions} disabled={onlineOff ? { Online: 'Belum diaktifkan oleh klinik' } : {}} />
              <div className="small text-muted mt-2">
                <i className="bi bi-info-circle me-1" />
                {ambil === 'Kirim'
                  ? (payCfg?.online ? 'Pesanan dikirim dibayar online. Total sudah termasuk ongkir.' : 'Pembayaran online belum aktif: transfer manual ke rekening klinik, lalu kirim bukti via WhatsApp.')
                  : metodeAktif === 'Online' ? 'Tombol "Bayar Sekarang" muncul setelah pesanan dibuat.' : 'Dibayar di kasir klinik saat pengambilan (tunai, debit, atau QRIS).'}
              </div>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="detail-price-card sticky-card">
              <div className="booking-summary-head">
                <i className="bi bi-bag-heart" />
                <span>Ringkasan Pesanan</span>
              </div>
              <div className="booking-summary-body">
                <div className="booking-summary-row">
                  <span>{product ? `${product.nama_produk} (${n || 0}×)` : 'Produk'}</span>
                  <strong>{rupiah(subtotal)}</strong>
                </div>
                <div className="booking-summary-row"><span>Pengambilan</span><strong>{ambil === 'Kirim' ? 'Kirim ke alamat' : 'Ambil di klinik'}</strong></div>
                {ambil === 'Kirim' && <div className="booking-summary-row"><span>Ongkos kirim</span><strong>{ongkir ? rupiah(ongkir) : 'Pilih wilayah'}</strong></div>}
                {potongan.diskon > 0 && <div className="booking-summary-row text-success"><span className="text-success">Potongan</span><strong>- {rupiah(potongan.diskon)}</strong></div>}

                <div className="booking-summary-total">
                  <span className="fw-semibold">Total Bayar</span>
                  <strong>{rupiah(total)}</strong>
                </div>

                <div className="booking-pay-box">
                  <span className="text-muted">Pembayaran</span>
                  <span className="chip st-rose">
                    <i className={`bi ${PAYMENT_OPTIONS[metodeAktif]?.icon || 'bi-wallet2'}`} />
                    {metodeAktif === 'Online' ? 'Bayar Online' : metodeAktif === 'Kasir' ? 'Kasir Klinik' : (PAYMENT_OPTIONS[metodeAktif]?.judul || '-')}
                  </span>
                </div>
                <div className="small text-muted mt-2 text-center"><i className="bi bi-shield-check me-1" />Stok langsung dicadangkan untuk Anda.</div>
                <button className="btn btn-clinic w-100 py-2 mt-3 fw-semibold" disabled={!canSubmit}>
                  {saving ? <><span className="spinner-border spinner-border-sm me-2" />Memproses...</> : <><i className="bi bi-bag-check me-2" />{metodeAktif === 'Online' ? 'Buat Pesanan & Bayar' : 'Buat Pesanan'}</>}
                </button>
                {!canSubmit && !saving && <div className="small text-muted mt-2 text-center">Lengkapi produk, data diri{ambil === 'Kirim' ? ', alamat, dan wilayah' : ''}.</div>}
              </div>
            </div>
          </div>
        </div>
      </form>
    </>
  );
}
