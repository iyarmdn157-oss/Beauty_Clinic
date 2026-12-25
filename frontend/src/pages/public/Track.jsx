import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import InvoiceModal from '../../components/Invoice';
import PaymentInfo from '../../components/PaymentInfo';
import { useConfirm, useToast } from '../../components/Feedback';
import { PAYMENT_OPTIONS } from '../../config';
import { canCancel, formatDate, isOrder, payClass, rupiah, statusClass, statusLabel } from '../../utils';

/** Lacak pesanan / booking tanpa login: nomor + No. HP */
export default function Track() {
  const toast = useToast();
  const confirm = useConfirm();
  const [params] = useSearchParams();
  const [kode, setKode] = useState(params.get('kode') || '');
  const [hp, setHp] = useState('');
  const [trx, setTrx] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [invoice, setInvoice] = useState(false);

  const search = async (e) => {
    e?.preventDefault();
    setLoading(true); setError(''); setTrx(null);
    try {
      setTrx((await api.post('/public/track', { kode, hp })).data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { document.title = 'Lacak Pesanan — Aesthetic Beauty Clinic'; }, []);

  const cancel = async () => {
    if (!(await confirm({ title: 'Batalkan', message: `Batalkan ${isOrder(trx) ? 'pesanan' : 'booking'} ${trx.kode_invoice}?`, confirmText: 'Ya, Batalkan' }))) return;
    try {
      await api.post('/public/track/cancel', { kode, hp });
      toast.success('Berhasil dibatalkan.');
      search();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const terimaPesanan = async () => {
    if (!(await confirm({ title: 'Konfirmasi Pesanan Diterima', message: `Sudah menerima pesanan ${trx.kode_invoice} dalam kondisi baik?`, confirmText: 'Ya, Sudah Diterima' }))) return;
    try {
      const res = await api.post('/public/track/diterima', { kode, hp });
      toast.success(res.data.message);
      search();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / Lacak Pesanan</div>
          <h1 className="font-serif">Lacak Pesanan</h1>
          <p className="text-muted mb-0">Masukkan nomor booking/pesanan dan No. HP yang Anda gunakan saat memesan.</p>
        </div>
      </div>
      <div className="pub-container py-4" style={{ maxWidth: 760 }}>
        <form onSubmit={search} className="card-clinic card-body-pad mb-4">
          <div className="row g-3 align-items-end">
            <div className="col-md-5"><label className="form-label">Nomor Booking / Pesanan</label><input className="form-control" value={kode} onChange={(e) => setKode(e.target.value)} placeholder="INV-20261230-0012" required /></div>
            <div className="col-md-4"><label className="form-label">No. HP</label><input className="form-control" inputMode="tel" value={hp} onChange={(e) => setHp(e.target.value)} placeholder="081234567890" required /></div>
            <div className="col-md-3"><button className="btn btn-clinic w-100" disabled={loading}>{loading ? 'Mencari...' : <><i className="bi bi-search me-1" />Lacak</>}</button></div>
          </div>
        </form>

        {error && <div className="alert alert-danger"><i className="bi bi-exclamation-circle me-2" />{error}</div>}

        {trx && (
          <div className="card-clinic">
            <div className="card-head">
              <h6>{trx.kode_invoice}</h6>
              <span className="d-flex gap-2"><span className={`chip ${statusClass(trx.status)}`}>{statusLabel(trx)}</span><span className={`chip ${payClass(trx.status_bayar)}`}>{trx.status_bayar}</span></span>
            </div>
            <div className="card-body-pad">
              <div className="row g-3">
                <div className="col-md-6"><div className="text-muted small">Atas nama</div><div className="fw-semibold">{trx.nama_pasien}</div></div>
                <div className="col-md-6"><div className="text-muted small">{isOrder(trx) ? 'Dipesan pada' : 'Jadwal'}</div>
                  <div className="fw-semibold">{formatDate(trx.tanggal_transaksi, true)}{trx.jam_mulai && `, ${trx.jam_mulai} – ${trx.jam_selesai}`}</div></div>
                {!isOrder(trx) && <>
                  <div className="col-md-6"><div className="text-muted small">Treatment</div><div className="fw-semibold">{trx.nama_treatment}</div></div>
                  <div className="col-md-6"><div className="text-muted small">Dokter</div><div className="fw-semibold">{trx.nama_dokter}</div></div>
                </>}
                {trx.nama_produk && <div className="col-md-6"><div className="text-muted small">Skincare</div><div className="fw-semibold">{trx.nama_produk} ({trx.qty_product}x)</div></div>}
                {isOrder(trx) && <div className="col-md-6"><div className="text-muted small">Pengambilan</div><div className="fw-semibold">{trx.metode_ambil}</div></div>}
                {trx.alamat_kirim && <div className="col-12"><div className="text-muted small">Alamat pengiriman</div><div className="fw-semibold">{trx.alamat_kirim}</div></div>}
                {Number(trx.ongkir) > 0 && <div className="col-md-6"><div className="text-muted small">Ongkos kirim</div><div className="fw-semibold">{rupiah(trx.ongkir)} · {trx.wilayah_kirim}</div></div>}
                {(trx.kurir || trx.no_resi) && (
                  <div className="col-12">
                    <div className="p-2 px-3 rounded d-flex flex-wrap justify-content-between align-items-center gap-2" style={{ background: 'var(--blush-soft)', border: '1px solid var(--line)' }}>
                      <div className="small">
                        <i className="bi bi-truck me-1 text-rose" />
                        <strong>Pengiriman:</strong> {trx.kurir || '-'}
                        {trx.no_resi && <> · Resi: <strong className="user-select-all">{trx.no_resi}</strong></>}
                      </div>
                      {trx.no_resi && (
                        <button
                          type="button"
                          className="btn btn-sm btn-soft"
                          onClick={() => { navigator.clipboard?.writeText(trx.no_resi); toast.success('No. resi disalin.'); }}
                        >
                          <i className="bi bi-copy me-1" />Salin Resi
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <div className="col-md-6"><div className="text-muted small">Metode pembayaran</div><div className="fw-semibold">{PAYMENT_OPTIONS[trx.metode_bayar]?.judul || trx.metode_bayar}</div></div>
                <div className="col-md-6"><div className="text-muted small">Total</div><div className="price fs-5">{rupiah(trx.total_bayar)}</div></div>
              </div>
              <div className="mt-3"><PaymentInfo trx={trx} onPaid={setTrx} /></div>
              <div className="d-flex gap-2 mt-4 flex-wrap">
                {trx.status !== 'Batal' && <button className="btn btn-ghost" onClick={() => setInvoice(true)}><i className="bi bi-receipt me-1" />Bukti / Struk</button>}
                {isOrder(trx) && trx.status === 'Dikirim' && trx.status_bayar === 'Lunas' && (
                  <button className="btn btn-clinic" onClick={terimaPesanan}><i className="bi bi-box-seam-fill me-1" />Pesanan Diterima</button>
                )}
                {canCancel(trx) && <button className="btn btn-icon del px-3 w-auto" onClick={cancel}>Batalkan</button>}
                {['Reservasi', 'Diproses', 'Dikirim'].includes(trx.status) && !canCancel(trx) && !(isOrder(trx) && trx.status === 'Dikirim' && trx.status_bayar === 'Lunas') && (
                  <small className="text-muted align-self-center">Untuk perubahan, hubungi klinik via WhatsApp.</small>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      {invoice && trx && <InvoiceModal trx={trx} onClose={() => setInvoice(false)} />}
    </>
  );
}
