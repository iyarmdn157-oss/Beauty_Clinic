import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { getUser } from '../../auth';
import { CLINIC } from '../../config';
import { useToast } from '../../components/Feedback';
import { formatDate, formatNow, printDocument, rupiah, statusClass, toISODate } from '../../utils';

const EMPTY_SUMMARY = { jumlah_data: 0, transaksi_selesai: 0, produk_terjual: 0, omzet_bersih: 0, transaksi_reservasi: 0, transaksi_batal: 0 };

export default function Report() {
  const toast = useToast();
  const user = getUser();
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [status, setStatus] = useState('Semua');
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);

  // Data dimuat ulang otomatis setiap filter berubah
  useEffect(() => {
    if (start && end && start > end) { toast.warning('Tanggal awal tidak boleh melebihi tanggal akhir.'); return; }
    let cancelled = false;
    setLoading(true);
    api.get('/reports', { params: { start, end, status } })
      .then((res) => { if (!cancelled) { setData(res.data.data); setSummary(res.data.summary); } })
      .catch((err) => !cancelled && toast.error(errMsg(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [start, end, status, toast]);

  // Preset rentang tanggal
  const preset = (type) => {
    const now = new Date();
    if (type === 'bulan') { setStart(toISODate(new Date(now.getFullYear(), now.getMonth(), 1))); setEnd(toISODate(new Date(now.getFullYear(), now.getMonth() + 1, 0))); }
    if (type === 'lalu') { setStart(toISODate(new Date(now.getFullYear(), now.getMonth() - 1, 1))); setEnd(toISODate(new Date(now.getFullYear(), now.getMonth(), 0))); }
    if (type === 'tahun') { setStart(`${now.getFullYear()}-01-01`); setEnd(`${now.getFullYear()}-12-31`); }
  };
  const reset = () => { setStart(''); setEnd(''); setStatus('Semua'); };

  const periode = start || end ? `${start ? formatDate(start, true) : 'Awal'} s/d ${end ? formatDate(end, true) : 'Sekarang'}` : 'Seluruh Periode';
  const printedAt = formatNow();

  // Excel: berkas CSV bertitik-koma (pemisah standar Excel Indonesia), terbuka langsung di Excel dengan kolom rapi
  const unduhExcel = () => {
    const sel = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const baris = [
      ['No', 'No. Invoice', 'Tanggal', 'Jam', 'Pasien', 'Dokter', 'Layanan', 'Produk', 'Qty', 'Status', 'Metode Bayar', 'Status Bayar', 'Potongan', 'Ongkir', 'Total'],
      ...data.map((r, i) => [i + 1, r.kode_invoice, String(r.tanggal_transaksi).slice(0, 10), r.jam_mulai || '', r.nama_pasien, r.nama_dokter, r.nama_treatment,
        r.nama_produk || '', r.qty_product || 0, r.status, r.metode_bayar, r.status_bayar, Number(r.diskon || 0), Number(r.ongkir || 0), Number(r.total_bayar || 0)]),
      [],
      ['', '', '', '', '', '', '', '', '', '', '', '', '', 'Omzet bersih (Selesai)', Number(summary.omzet_bersih)],
    ];
    const isi = `sep=;\r\n${baris.map((b) => b.map(sel).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([`\ufeff${isi}`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-klinik-${start || 'awal'}-sd-${end || toISODate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="page-header no-print">
        <div><h3 className="font-serif">Laporan Klinik</h3><p>Rekapitulasi transaksi, penjualan skincare, dan pendapatan.</p></div>
        <div className="d-flex gap-2 flex-wrap">
          <button className="btn btn-soft" onClick={unduhExcel} disabled={loading || data.length === 0}>
            <i className="bi bi-file-earmark-excel me-2" />Unduh Excel
          </button>
          <button className="btn btn-clinic" onClick={() => printDocument('report', 'A4 portrait; margin: 12mm')} disabled={loading}>
            <i className="bi bi-printer me-2" />Cetak Laporan / Simpan PDF
          </button>
        </div>
      </div>

      {/* ===== FILTER (tidak ikut tercetak) ===== */}
      <div className="card-clinic mb-4 no-print">
        <div className="card-body-pad">
          <div className="row g-3 align-items-end">
            <div className="col-md-3 col-6"><label className="form-label">Dari Tanggal</label><input type="date" className="form-control" value={start} onChange={(e) => setStart(e.target.value)} /></div>
            <div className="col-md-3 col-6"><label className="form-label">Sampai Tanggal</label><input type="date" className="form-control" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
            <div className="col-md-3">
              <label className="form-label">Status Transaksi</label>
              <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option>Semua</option><option>Selesai</option><option>Reservasi</option><option>Diproses</option><option>Dikirim</option><option>Batal</option>
              </select>
            </div>
            <div className="col-md-3"><button className="btn btn-ghost w-100" onClick={reset}><i className="bi bi-arrow-counterclockwise me-1" />Reset Filter</button></div>
          </div>
          <div className="d-flex flex-wrap gap-2 mt-3 align-items-center">
            <small className="text-muted me-1">Cepat:</small>
            <button className="btn btn-soft btn-sm" onClick={() => preset('bulan')}>Bulan Ini</button>
            <button className="btn btn-soft btn-sm" onClick={() => preset('lalu')}>Bulan Lalu</button>
            <button className="btn btn-soft btn-sm" onClick={() => preset('tahun')}>Tahun Ini</button>
          </div>
        </div>
      </div>

      {/* ===== DOKUMEN LAPORAN (area yang dicetak) ===== */}
      <div className="card-clinic report-doc card-body-pad">
        <div className="doc-kop">
          <div className="logo"><i className="bi bi-stars" /></div>
          <div>
            <h4>{CLINIC.nama}</h4>
            <p>{CLINIC.alamat}</p>
            <p>Telp: {CLINIC.telp} · Email: {CLINIC.email}</p>
          </div>
        </div>

        <div className="doc-title">Laporan Rekapitulasi Transaksi &amp; Pendapatan Klinik</div>
        <table className="doc-meta mb-2">
          <tbody>
            <tr><td>Periode</td><td>: {periode}</td></tr>
            <tr><td>Status Transaksi</td><td>: {status}</td></tr>
            <tr><td>Tanggal Cetak</td><td>: {printedAt}</td></tr>
            <tr><td>Dicetak Oleh</td><td>: {user?.nama_lengkap}</td></tr>
          </tbody>
        </table>

        <div className="report-summary">
          <div className="box"><small>Jumlah Transaksi Selesai</small><strong>{summary.transaksi_selesai}</strong></div>
          <div className="box"><small>Total Produk Terjual</small><strong>{summary.produk_terjual} pcs</strong></div>
          <div className="box"><small>Total Omzet Bersih</small><strong>{rupiah(summary.omzet_bersih)}</strong></div>
        </div>

        <div className="table-responsive">
          <table className="report-table">
            <thead>
              <tr><th style={{ width: 36 }}>No</th><th>No. Invoice</th><th>Tanggal</th><th>Pasien</th><th>Dokter</th><th>Layanan &amp; Produk</th><th>Status</th><th>Pembayaran</th><th>Subtotal</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="9" className="text-center text-muted py-4">Memuat data...</td></tr>}
              {!loading && data.length === 0 && <tr><td colSpan="9" className="text-center text-muted py-4">Tidak ada data transaksi pada filter ini.</td></tr>}
              {!loading && data.map((r, i) => (
                <tr key={r.id_transaction}>
                  <td className="text-center">{i + 1}</td>
                  <td className="text-nowrap">{r.kode_invoice}</td>
                  <td className="text-nowrap">{formatDate(r.tanggal_transaksi)}{r.jam_mulai && <small className="d-block">{r.jam_mulai}</small>}</td>
                  <td>{r.nama_pasien}</td>
                  <td>{r.nama_dokter}</td>
                  <td>{r.nama_treatment}{r.nama_produk ? ` + ${r.nama_produk} (${r.qty_product}x)` : ''}</td>
                  <td className="text-center"><span className={`chip ${statusClass(r.status)}`}>{r.status}</span></td>
                  <td className="text-center text-nowrap">{r.metode_bayar}<small className="d-block">{r.status_bayar}</small></td>
                  <td className="text-end text-nowrap">{rupiah(r.total_bayar)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan="8" className="text-end">TOTAL OMZET BERSIH (transaksi berstatus Selesai)</td><td className="text-end text-nowrap">{rupiah(summary.omzet_bersih)}</td></tr>
            </tfoot>
          </table>
        </div>
        <p className="small text-muted mt-2 mb-0">
          Total {summary.jumlah_data} data: {summary.transaksi_selesai} selesai, {summary.transaksi_reservasi} reservasi/diproses/dikirim, {summary.transaksi_batal} batal.
          Omzet bersih hanya menghitung transaksi berstatus Selesai.
        </p>

        <div className="signature-row">
          <div className="signature-box">
            <div>&nbsp;</div>
            <div>Admin / Pembuat Laporan</div>
            <div className="space" />
            <div className="name">{user?.nama_lengkap}</div>
          </div>
          <div className="signature-box">
            <div>{CLINIC.kota}, {formatDate(toISODate(), true)}</div>
            <div>{CLINIC.jabatanPimpinan}</div>
            <div className="space" />
            <div className="name">{CLINIC.pimpinan}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
