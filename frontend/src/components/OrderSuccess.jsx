import { useState } from 'react';
import { Link } from 'react-router-dom';
import InvoiceModal from './Invoice';
import PaymentInfo from './PaymentInfo';
import { PAYMENT_OPTIONS } from '../config';
import { formatDate, isOrder, isShip, payClass, rupiah } from '../utils';

/** Layar sukses setelah booking / pesanan (juga untuk tamu tanpa akun) */
export default function OrderSuccess({ trx: initialTrx, guest, autoPay = false }) {
  const [trx, setTrx] = useState(initialTrx);
  const [invoice, setInvoice] = useState(false);
  const order = isOrder(trx);
  return (
    <div className="pub-container py-5">
      <div className="card-clinic mx-auto" style={{ maxWidth: 640 }}>
        <div className="success-box">
          <div className="big"><i className="bi bi-check-lg" /></div>
          <h3 className="font-serif">{order ? 'Pesanan Berhasil!' : 'Booking Berhasil!'}</h3>
          <p className="text-muted">
            {order
              ? (isShip(trx) ? 'Pesanan Anda sedang diproses dan akan dikirim ke alamat Anda.' : 'Pesanan Anda dicadangkan. Silakan ambil di klinik.')
              : 'Jadwal Anda sudah dikunci. Mohon datang 10 menit sebelum jam yang dipilih.'}
          </p>
          <div className="text-start card-clinic card-body-pad my-4" style={{ background: 'var(--blush-soft)' }}>
            <div className="d-flex justify-content-between mb-2"><span className="text-muted">{order ? 'No. Pesanan' : 'No. Booking'}</span><strong>{trx.kode_invoice}</strong></div>
            <div className="d-flex justify-content-between mb-2"><span className="text-muted">Atas nama</span><strong>{trx.nama_pasien}</strong></div>
            {!order && <>
              <div className="d-flex justify-content-between mb-2"><span className="text-muted">Treatment</span><strong>{trx.nama_treatment}</strong></div>
              <div className="d-flex justify-content-between mb-2"><span className="text-muted">Jadwal</span><strong>{formatDate(trx.tanggal_transaksi, true)}, {trx.jam_mulai} – {trx.jam_selesai}</strong></div>
              <div className="d-flex justify-content-between mb-2"><span className="text-muted">Dokter</span><strong>{trx.nama_dokter}</strong></div>
            </>}
            {trx.nama_produk && <div className="d-flex justify-content-between mb-2"><span className="text-muted">Skincare</span><strong>{trx.nama_produk} ({trx.qty_product}x)</strong></div>}
            {order && <div className="d-flex justify-content-between mb-2"><span className="text-muted">Pengambilan</span><strong>{trx.metode_ambil}</strong></div>}
            {order && trx.alamat_kirim && <div className="d-flex justify-content-between mb-2 gap-3"><span className="text-muted">Alamat</span><strong className="text-end">{trx.alamat_kirim}</strong></div>}
            <div className="d-flex justify-content-between mb-2 align-items-center"><span className="text-muted">Pembayaran</span>
              <span><strong>{PAYMENT_OPTIONS[trx.metode_bayar]?.judul || trx.metode_bayar}</strong> <span className={`chip ${payClass(trx.status_bayar)} ms-1`}>{trx.status_bayar}</span></span></div>
            {Number(trx.ongkir) > 0 && <div className="d-flex justify-content-between mb-2"><span className="text-muted">Ongkos kirim</span><strong>{rupiah(trx.ongkir)}</strong></div>}
            <div className="d-flex justify-content-between border-top pt-2"><span className="text-muted">Total{order && isShip(trx) && !Number(trx.ongkir) ? ' (belum termasuk ongkir)' : ''}</span><strong className="price">{rupiah(trx.total_bayar)}</strong></div>
          </div>
          <div className="text-start mb-4"><PaymentInfo trx={trx} onPaid={setTrx} autoStart={autoPay} /></div>

          {guest && (
            <div className="alert alert-light border text-start small">
              <i className="bi bi-info-circle me-1 text-rose" />
              <strong>Simpan nomor {order ? 'pesanan' : 'booking'} di atas.</strong> Anda bisa memantau atau membatalkannya kapan saja lewat menu <Link to={`/lacak?kode=${trx.kode_invoice}`}>Lacak Pesanan</Link> menggunakan nomor tersebut dan No. HP Anda. Tidak perlu membuat akun.
            </div>
          )}
          <div className="d-flex gap-2 justify-content-center flex-wrap">
            <Link to={`/lacak?kode=${trx.kode_invoice}`} className="btn btn-clinic">Lacak Pesanan</Link>
            <button className="btn btn-ghost" onClick={() => setInvoice(true)}><i className="bi bi-printer me-1" />Cetak Bukti</button>
            <Link to="/" className="btn btn-ghost">Kembali ke Beranda</Link>
          </div>
          {guest && <div className="small text-muted mt-3">Ingin riwayat tersimpan otomatis? <Link to="/daftar">Buat akun (opsional)</Link> dengan No. HP yang sama.</div>}
        </div>
      </div>
      {invoice && <InvoiceModal trx={trx} onClose={() => setInvoice(false)} />}
    </div>
  );
}
