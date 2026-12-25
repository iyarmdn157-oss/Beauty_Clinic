import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import InvoiceModal from '../../components/Invoice';
import { useToast } from '../../components/Feedback';
import { KASIR_METHODS, PAYMENT_OPTIONS } from '../../config';
import { formatDate, isOrder, isShip, rupiah, statusClass } from '../../utils';

const QUICK = [50000, 100000, 200000, 500000];

/** Kasir: menerima pembayaran di klinik (Tunai / Debit / QRIS / Transfer) untuk booking & pesanan yang belum lunas */
export default function Kasir() {
  const toast = useToast();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || ''); // diisi bila datang dari Kunjungan Pasien
  const [data, setData] = useState({ tagihan: [], hariIni: { jumlah: 0, total: 0, perMetode: [] } });
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState(null);
  const [metode, setMetode] = useState('Tunai');
  const [diterima, setDiterima] = useState('');
  const [selesai, setSelesai] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasil, setHasil] = useState(null); // { transaction, kembalian }
  const [invoice, setInvoice] = useState(null);

  const load = useCallback(async (query = '') => {
    try {
      setData((await api.get('/kasir', { params: { q: query } })).data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => {
    const t = setTimeout(() => load(q), 250); // tunda sedikit saat mengetik
    return () => clearTimeout(t);
  }, [q, load]);

  const pick = (t) => {
    setSel(t); setHasil(null); setDiterima('');
    setMetode(KASIR_METHODS.includes(t.metode_bayar) ? t.metode_bayar : 'Tunai');
    setSelesai(isOrder(t) && !isShip(t)); // produk ambil di klinik: bayar = diserahkan
  };

  const total = sel ? Number(sel.total_bayar) : 0;
  const uang = Number(diterima) || 0;
  const kurang = metode === 'Tunai' && uang < total;
  const kembalian = metode === 'Tunai' ? Math.max(0, uang - total) : 0;
  const bisaSelesai = sel && (!isOrder(sel) || !isShip(sel));

  const bayar = async () => {
    setSaving(true);
    try {
      const res = await api.post(`/kasir/bayar/${sel.id_transaction}`, { metode, uang_diterima: metode === 'Tunai' ? uang : undefined, tandai_selesai: selesai && bisaSelesai });
      toast.success(res.data.message);
      setHasil(res.data); setSel(null);
      load(q);
    } catch (err) {
      toast.error(errMsg(err));
      load(q);
    } finally {
      setSaving(false);
    }
  };

  const h = data.hariIni;
  return (
    <div>
      <div className="page-header">
        <div><h3 className="font-serif">Kasir</h3><p>Cari nomor invoice atau nama pelanggan, terima pembayaran, lalu cetak struk. Pembayaran online masuk otomatis.</p></div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-4"><div className="card-clinic card-body-pad"><small className="text-muted">Diterima hari ini</small><div className="fs-4 fw-semibold price">{rupiah(h.total)}</div><small className="text-muted">{h.jumlah} transaksi lunas</small></div></div>
        <div className="col-md-8"><div className="card-clinic card-body-pad h-100">
          <small className="text-muted">Per metode (hari ini)</small>
          <div className="d-flex flex-wrap gap-2 mt-2">
            {h.perMetode.length === 0 && <span className="text-muted small">Belum ada pembayaran.</span>}
            {h.perMetode.map((m) => <span key={m.metode} className="chip st-rose">{m.metode} · {m.jumlah}× · {rupiah(m.total)}</span>)}
          </div>
        </div></div>
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card-clinic">
            <div className="card-head"><h6><i className="bi bi-hourglass-split me-2 text-rose" />Tagihan Belum Dibayar</h6><span className="chip st-warning">{data.tagihan.length}</span></div>
            <div className="filter-bar">
              <div className="input-icon grow"><i className="bi bi-search" /><input className="form-control" autoFocus placeholder="No. invoice, nama, atau No. HP..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
            </div>
            <div className="list-group list-group-flush">
              {loading && <div className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat...</div>}
              {!loading && data.tagihan.length === 0 && <div className="empty-state"><i className="bi bi-check2-circle" /><p className="mt-2 mb-0">{q ? 'Tidak ada tagihan yang cocok.' : 'Semua transaksi sudah lunas.'}</p></div>}
              {data.tagihan.map((t) => (
                <button key={t.id_transaction} type="button" onClick={() => pick(t)}
                  className={`list-group-item list-group-item-action d-flex justify-content-between align-items-center gap-3 ${sel?.id_transaction === t.id_transaction ? 'active-bill' : ''}`}>
                  <span>
                    <strong>{t.kode_invoice}</strong> <span className={`chip ${statusClass(t.status)} ms-1`}>{t.status}</span>
                    {t.metode_bayar === 'Online' && <span className="chip st-gold ms-1">Pilih online</span>}
                    <small className="d-block text-muted">{t.nama_pasien} · {isOrder(t) ? 'Pesanan produk' : `${t.nama_treatment} · ${formatDate(t.tanggal_transaksi)} ${t.jam_mulai || ''}`}</small>
                  </span>
                  <strong className="text-nowrap">{rupiah(t.total_bayar)}</strong>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card-clinic summary-panel">
            <div className="card-head"><h6><i className="bi bi-cash-coin me-2 text-rose" />Terima Pembayaran</h6></div>
            <div className="card-body-pad">
              {hasil && !sel && (
                <div className="alert alert-success">
                  <div className="fw-semibold"><i className="bi bi-check-circle-fill me-1" />{hasil.transaction.kode_invoice} lunas</div>
                  {hasil.transaction.metode_bayar === 'Tunai' && <div>Kembalian: <strong>{rupiah(hasil.kembalian)}</strong></div>}
                  <div className="d-flex gap-2 mt-2"><button className="btn btn-sm btn-clinic" onClick={() => setInvoice(hasil.transaction)}><i className="bi bi-printer me-1" />Cetak Struk</button></div>
                </div>
              )}
              {!sel && !hasil && <div className="text-muted text-center py-4"><i className="bi bi-hand-index fs-3 d-block mb-2" />Pilih tagihan di sebelah kiri.</div>}
              {!sel && hasil && <div className="text-muted small text-center">Pilih tagihan berikutnya di sebelah kiri.</div>}
              {sel && <>
                <div className="summary-line"><span className="text-muted">Invoice</span><strong>{sel.kode_invoice}</strong></div>
                <div className="summary-line"><span className="text-muted">Atas nama</span><strong className="text-end">{sel.nama_pasien}</strong></div>
                <div className="summary-line"><span>{isOrder(sel) ? 'Pesanan skincare' : sel.nama_treatment}{sel.nama_produk && <small>{!isOrder(sel) && '+ '}{sel.nama_produk} ({sel.qty_product}x)</small>}</span><strong>{rupiah(total)}</strong></div>
                {isShip(sel) && <div className="small text-muted">{Number(sel.ongkir) > 0 ? `Sudah termasuk ongkir ${rupiah(sel.ongkir)}.` : 'Pesanan dikirim — pastikan total sudah termasuk ongkir.'}</div>}
                {sel.metode_bayar === 'Online' && <div className="alert alert-warning small py-2 mt-2 mb-0">Pelanggan memilih <strong>bayar online</strong> tetapi belum membayar. Hanya terima di kasir jika pelanggan memang membayar langsung.</div>}
                <div className="summary-total"><span className="fw-semibold">Total Tagihan</span><strong>{rupiah(total)}</strong></div>

                <label className="form-label mt-3">Metode Pembayaran</label>
                <div className="d-flex flex-wrap gap-2">
                  {KASIR_METHODS.map((m) => (
                    <button key={m} type="button" className={`btn btn-sm ${metode === m ? 'btn-clinic' : 'btn-ghost'}`} onClick={() => setMetode(m)}>
                      <i className={`bi ${PAYMENT_OPTIONS[m].icon} me-1`} />{m}
                    </button>
                  ))}
                </div>

                {metode === 'Tunai' && <div className="mt-3">
                  <label className="form-label">Uang Diterima</label>
                  <input type="number" min="0" className={`form-control ${diterima && kurang ? 'is-invalid' : ''}`} value={diterima} onChange={(e) => setDiterima(e.target.value)} placeholder="0" />
                  <div className="d-flex flex-wrap gap-1 mt-2">
                    <button type="button" className="btn btn-sm btn-soft" onClick={() => setDiterima(String(total))}>Uang pas</button>
                    {QUICK.filter((n) => n >= total).slice(0, 3).map((n) => <button key={n} type="button" className="btn btn-sm btn-soft" onClick={() => setDiterima(String(n))}>{rupiah(n)}</button>)}
                  </div>
                  <div className="d-flex justify-content-between mt-2"><span className="text-muted">{diterima && kurang ? 'Kurang' : 'Kembalian'}</span>
                    <strong className={diterima && kurang ? 'text-danger' : ''}>{rupiah(diterima && kurang ? total - uang : kembalian)}</strong></div>
                </div>}
                {metode !== 'Tunai' && <div className="small text-muted mt-3">{metode === 'Transfer' ? 'Pastikan dana sudah masuk ke rekening klinik sebelum menekan tombol.' : metode === 'QRIS' ? 'Pastikan notifikasi QRIS sudah berhasil.' : 'Pastikan mesin EDC menunjukkan transaksi berhasil.'}</div>}

                {bisaSelesai && <div className="form-check mt-3">
                  <input id="selesai" className="form-check-input" type="checkbox" checked={selesai} onChange={(e) => setSelesai(e.target.checked)} />
                  <label htmlFor="selesai" className="form-check-label small">{isOrder(sel) ? 'Tandai pesanan Selesai (produk sudah diserahkan)' : 'Tandai booking Selesai (perawatan sudah dilakukan)'}</label>
                </div>}

                <button className="btn btn-clinic w-100 mt-3 py-2" disabled={saving || (metode === 'Tunai' && (!diterima || kurang))} onClick={bayar}>
                  {saving ? <><span className="spinner-border spinner-border-sm me-2" />Memproses...</> : <><i className="bi bi-check2-circle me-2" />Terima Pembayaran {rupiah(total)}</>}
                </button>
              </>}
            </div>
          </div>
        </div>
      </div>
      <InvoiceModal trx={invoice} onClose={() => setInvoice(null)} />
    </div>
  );
}
