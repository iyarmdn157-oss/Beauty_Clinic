import { useEffect, useRef, useState } from 'react';
import { errMsg } from '../api';
import { useToast } from './Feedback';
import { CLINIC } from '../config';
import { checkPayment, payOnline, usePaymentConfig } from '../payment';
import { isOrder, isShip, rupiah } from '../utils';

/**
 * Petunjuk + tombol pembayaran sesuai metode. onPaid(trx) dipanggil saat data transaksi diperbarui
 * (mis. setelah bayar online) agar halaman induk menampilkan status terbaru.
 */
export default function PaymentInfo({ trx, onPaid, autoStart = false }) {
  const toast = useToast();
  const cfg = usePaymentConfig();
  const [busy, setBusy] = useState(false);
  const metode = trx?.metode_bayar;
  const online = cfg?.online;

  const run = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); if (okMsg) toast.success(okMsg); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const bayar = () => run(() => payOnline(trx, (t) => { onPaid?.(t); if (t.status_bayar === 'Lunas') toast.success('Pembayaran berhasil. Terima kasih!'); }));
  const cek = () => run(async () => {
    const t = await checkPayment(trx);
    onPaid?.(t);
    if (t.status_bayar !== 'Lunas') toast.warning('Pembayaran belum diterima. Jika Anda sudah membayar, tunggu beberapa saat lalu cek lagi.');
  });

  // Pilih "Bayar Online" -> popup pembayaran langsung terbuka (sekali) begitu halaman ini tampil
  const started = useRef(false);
  useEffect(() => {
    if (autoStart && online && metode === 'Online' && trx?.status_bayar !== 'Lunas' && !started.current) { started.current = true; bayar(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  if (!trx || trx.status === 'Batal') return null;
  if (trx.status_bayar === 'Lunas') {
    return <div className="alert alert-success small mb-0"><i className="bi bi-check-circle-fill me-1" />Pembayaran sudah diterima (Lunas){trx.metode_bayar === 'Online' ? ' lewat pembayaran online' : ''}. Terima kasih!</div>;
  }
  const waText = `Halo ${CLINIC.nama}, saya ingin konfirmasi pembayaran ${isOrder(trx) ? 'pesanan' : 'booking'} ${trx.kode_invoice} a.n. ${trx.nama_pasien} sebesar ${rupiah(trx.total_bayar)}.`;
  const wa = `https://wa.me/${CLINIC.whatsapp}?text=${encodeURIComponent(waText)}`;

  if (metode === 'Online' || (metode === 'Kasir' && online)) {
    return (
      <div className="alert alert-light border small mb-0">
        {metode === 'Online'
          ? <div className="fw-semibold mb-1"><i className="bi bi-phone me-1 text-rose" />Selesaikan pembayaran online Anda</div>
          : <div className="mb-1"><i className="bi bi-shop me-1 text-rose" />Anda memilih <strong>bayar di kasir klinik</strong> (tunai, debit, atau QRIS) saat {isOrder(trx) ? 'mengambil pesanan' : 'kunjungan'}. Tunjukkan nomor {isOrder(trx) ? 'pesanan' : 'booking'} Anda.</div>}
        {online && (
          <div className="d-flex gap-2 flex-wrap mt-1">
            <button className="btn btn-sm btn-clinic" disabled={busy} onClick={bayar}><i className="bi bi-credit-card me-1" />{metode === 'Online' ? 'Bayar Sekarang' : 'Bayar Online Saja'}</button>
            {metode === 'Online' && <button className="btn btn-sm btn-ghost" disabled={busy} onClick={cek}><i className="bi bi-arrow-repeat me-1" />Cek status pembayaran</button>}
          </div>
        )}
        {metode === 'Online' && <div className="text-muted mt-2">Selesaikan dalam <strong>{cfg?.payTimeoutMin || 60} menit</strong>, jika tidak {isOrder(trx) ? 'pesanan' : 'booking'} dibatalkan otomatis. Pilih QRIS, Virtual Account bank, e-wallet, atau kartu. Status otomatis menjadi <strong>Lunas</strong> setelah pembayaran berhasil.{isShip(trx) && !Number(trx.ongkir) && ' Total belum termasuk ongkir; admin akan mengonfirmasi via WhatsApp.'}</div>}
      </div>
    );
  }
  if (metode === 'Transfer') {
    return (
      <div className="alert alert-light border small mb-0">
        <div className="fw-semibold mb-1"><i className="bi bi-bank me-1 text-rose" />Transfer ke salah satu rekening berikut</div>
        {CLINIC.rekening.map((r) => (
          <div key={r.bank} className="d-flex justify-content-between gap-3"><span>{r.bank} · a.n. {r.atasNama}</span><strong>{r.noRek}</strong></div>
        ))}
        <div className="d-flex justify-content-between gap-3 border-top mt-2 pt-2"><span>Jumlah transfer</span><strong className="price">{rupiah(trx.total_bayar)}</strong></div>
        {isShip(trx) && !Number(trx.ongkir) && <div className="text-muted mt-1">Belum termasuk ongkir — admin akan mengonfirmasi total akhir via WhatsApp.</div>}
        <a className="btn btn-sm btn-clinic mt-2" href={wa} target="_blank" rel="noreferrer"><i className="bi bi-whatsapp me-1" />Kirim bukti transfer via WhatsApp</a>
        <div className="text-muted mt-1">Status menjadi <strong>Lunas</strong> setelah admin memverifikasi transfer Anda.</div>
      </div>
    );
  }
  return (
    <div className="alert alert-light border small mb-0">
      <i className="bi bi-shop me-1 text-rose" />Bayar di <strong>kasir klinik</strong> saat {isOrder(trx) ? 'mengambil pesanan' : 'kunjungan'}. Tunjukkan nomor {isOrder(trx) ? 'pesanan' : 'booking'} Anda.
    </div>
  );
}
