import Modal from './Modal';
import { CLINIC } from '../config';
import { getUser } from '../auth';
import { formatDate, formatNow, isOrder, printDocument, rupiah } from '../utils';


/** Modal nota/invoice satuan. Tombol "Cetak" hanya mencetak nota (lihat @media print di index.css). */
export default function InvoiceModal({ trx, onClose }) {
  if (!trx) return null;
  const user = getUser();
  // stempel mengikuti PEMBAYARAN (bukan status pesanan): lunas / belum bayar / dibatalkan
  const [stampClass, stampText] = trx.status === 'Batal' ? ['batal', 'DIBATALKAN'] : trx.status_bayar === 'Lunas' ? ['lunas', 'LUNAS'] : ['reservasi', 'BELUM BAYAR'];
  const order = isOrder(trx);
  const hargaTr = Number(trx.harga_treatment || 0);
  const qty = Number(trx.qty_product || 0);
  const hargaPr = Number(trx.harga_produk || 0);

  return (
    <Modal
      open
      size="lg"
      title={`${order ? 'Struk Pesanan' : 'Invoice'} ${trx.kode_invoice}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Tutup</button>
          <button className="btn btn-clinic" onClick={() => printDocument('invoice', 'A5 portrait; margin: 9mm')}>
            <i className="bi bi-printer me-2" />Cetak Struk / Invoice
          </button>
        </>
      }
    >
      <div className="invoice-sheet">
        <div className="doc-kop">
          <div className="logo"><i className="bi bi-stars" /></div>
          <div>
            <h4>{CLINIC.nama}</h4>
            <p>{CLINIC.alamat}</p>
            <p>Telp: {CLINIC.telp} · {CLINIC.email}</p>
          </div>
        </div>

        <div className="d-flex justify-content-between align-items-start">
          <div>
            <div className="doc-title text-start m-0">{order ? 'Struk Pesanan Skincare' : 'Invoice / Struk Pembayaran'}</div>
            <table className="doc-meta mt-2">
              <tbody>
                <tr><td>No. Invoice</td><td>: <strong>{trx.kode_invoice}</strong></td></tr>
                <tr><td>Tanggal</td><td>: {formatDate(trx.tanggal_transaksi, true)}{trx.jam_mulai ? `, ${trx.jam_mulai} – ${trx.jam_selesai} WIB` : ''}</td></tr>
                <tr><td>Pasien</td><td>: {trx.nama_pasien}</td></tr>
                {!order && <tr><td>Dokter / Terapis</td><td>: {trx.nama_dokter}</td></tr>}
                {order && <tr><td>Pengambilan</td><td>: {trx.metode_ambil || '-'}</td></tr>}
                {trx.alamat_kirim && <tr><td>Alamat</td><td>: {trx.alamat_kirim}</td></tr>}
                <tr><td>Pembayaran</td><td>: {trx.metode_bayar === 'Kasir' ? 'Bayar di kasir' : trx.metode_bayar === 'Online' && trx.kanal_bayar ? `Online (${trx.kanal_bayar})` : trx.metode_bayar || 'Tunai'} — {trx.status_bayar || 'Belum Bayar'}</td></tr>
                {trx.dibayar_pada && <tr><td>Dibayar pada</td><td>: {formatDate(trx.dibayar_pada, true)}, {String(trx.dibayar_pada).slice(11, 16)} WIB</td></tr>}
                <tr><td>Status</td><td>: {trx.status}</td></tr>
              </tbody>
            </table>
          </div>
          <span className={`stamp ${stampClass}`}>{stampText}</span>
        </div>

        <table className="invoice-table">
          <thead>
            <tr><th>Deskripsi</th><th style={{ width: 50, textAlign: 'center' }}>Qty</th><th style={{ width: 110, textAlign: 'right' }}>Harga</th><th style={{ width: 120, textAlign: 'right' }}>Subtotal</th></tr>
          </thead>
          <tbody>
            {!order && (
              <tr>
                <td><strong>{trx.nama_treatment}</strong><br /><small className="text-muted">{trx.kategori_treatment} · {trx.durasi_menit} menit</small></td>
                <td style={{ textAlign: 'center' }}>1</td>
                <td style={{ textAlign: 'right' }}>{rupiah(hargaTr)}</td>
                <td style={{ textAlign: 'right' }}>{rupiah(hargaTr)}</td>
              </tr>
            )}
            {trx.nama_produk && qty > 0 && (
              <tr>
                <td><strong>{trx.nama_produk}</strong><br /><small className="text-muted">Produk skincare</small></td>
                <td style={{ textAlign: 'center' }}>{qty}</td>
                <td style={{ textAlign: 'right' }}>{rupiah(hargaPr)}</td>
                <td style={{ textAlign: 'right' }}>{rupiah(hargaPr * qty)}</td>
              </tr>
            )}
            {Number(trx.ongkir) > 0 && (
              <tr>
                <td><strong>Ongkos kirim</strong><br /><small className="text-muted">{trx.wilayah_kirim}</small></td>
                <td style={{ textAlign: 'center' }}>1</td>
                <td style={{ textAlign: 'right' }}>{rupiah(trx.ongkir)}</td>
                <td style={{ textAlign: 'right' }}>{rupiah(trx.ongkir)}</td>
              </tr>
            )}
            {Number(trx.diskon) > 0 && (
              <tr>
                <td colSpan="3"><strong>Potongan</strong> <small className="text-muted">{[trx.kode_voucher && `voucher ${trx.kode_voucher}`, trx.poin_dipakai > 0 && `${trx.poin_dipakai} poin`].filter(Boolean).join(' + ')}</small></td>
                <td style={{ textAlign: 'right' }}>- {rupiah(trx.diskon)}</td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="invoice-total"><span>TOTAL BAYAR</span><span>{rupiah(trx.total_bayar)}</span></div>
        {trx.uang_diterima && (
          <div className="small mt-2 text-end">Tunai diterima: <strong>{rupiah(trx.uang_diterima)}</strong> · Kembalian: <strong>{rupiah(Number(trx.uang_diterima) - Number(trx.total_bayar))}</strong></div>
        )}

        <div className="d-flex justify-content-between align-items-end mt-4">
          <div className="small text-muted">
            Terima kasih atas kepercayaan Anda.<br />{trx.status_bayar === 'Lunas' ? 'Simpan struk ini sebagai bukti pembayaran.' : 'Dokumen ini belum merupakan bukti pembayaran lunas.'}
          </div>
          <div className="text-center small" style={{ minWidth: 150 }}>
            <div>Kasir / Admin</div>
            <div style={{ height: 48 }} />
            <strong>({user?.nama_lengkap || 'Admin'})</strong>
          </div>
        </div>
        <div className="text-center text-muted mt-3" style={{ fontSize: '0.7rem' }}>Dicetak: {formatNow()}</div>
      </div>
    </Modal>
  );
}
