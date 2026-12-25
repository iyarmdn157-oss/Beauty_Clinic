import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { getUser } from '../../auth';
import { CLINIC } from '../../config';
import { useToast } from '../../components/Feedback';
import { formatDate, formatNow, printDocument, rupiah, toISODate } from '../../utils';

export default function RekapKas() {
  const toast = useToast();
  const user = getUser();
  const [tanggal, setTanggal] = useState(toISODate());
  const [data, setData] = useState({ tanggal: toISODate(), ringkasan: { jumlah: 0, total: 0 }, perMetode: [], transaksi: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (tgl) => {
    setLoading(true);
    try {
      const r = await api.get('/kasir-rekap', { params: { date: tgl } });
      setData(r.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(tanggal); }, [tanggal, load]);

  const formatJam = (v) => {
    if (!v) return '-';
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return String(v).slice(11, 16);
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h3 className="font-serif">Rekap Kas Harian</h3>
          <p>Ringkasan pembayaran lunas per metode bayar.</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <input type="date" className="form-control" style={{ width: 'auto' }} value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          <button className="btn btn-soft" onClick={() => setTanggal(toISODate())}>Hari Ini</button>
          <button className="btn btn-clinic" onClick={() => printDocument('report', 'A4 portrait; margin: 12mm')} disabled={loading}>
            <i className="bi bi-printer me-2" />Cetak Rekap
          </button>
        </div>
      </div>

      <div className="card-clinic report-doc card-body-pad">
        <div className="doc-kop">
          <div className="logo"><i className="bi bi-stars" /></div>
          <div>
            <h4>{CLINIC.nama}</h4>
            <p>{CLINIC.alamat}</p>
            <p>Telp: {CLINIC.telp} · Email: {CLINIC.email}</p>
          </div>
        </div>

        <div className="doc-title">Rekap Kas Harian</div>
        <table className="doc-meta mb-2">
          <tbody>
            <tr><td>Tanggal</td><td>: {formatDate(tanggal, true)}</td></tr>
            <tr><td>Dicetak Pada</td><td>: {formatNow()}</td></tr>
            <tr><td>Petugas</td><td>: {user?.nama_lengkap}</td></tr>
          </tbody>
        </table>

        <div className="report-summary">
          <div className="box"><small>Transaksi Lunas</small><strong>{data.ringkasan.jumlah}</strong></div>
          <div className="box"><small>Jumlah Metode</small><strong>{data.perMetode.length}</strong></div>
          <div className="box"><small>Total Penerimaan</small><strong>{rupiah(data.ringkasan.total)}</strong></div>
        </div>

        <h6 className="mb-2 mt-3">Rincian per Metode Bayar</h6>
        <div className="table-responsive mb-4">
          <table className="report-table">
            <thead>
              <tr><th>Metode Bayar</th><th style={{ width: 140 }}>Jumlah Transaksi</th><th className="text-end" style={{ width: 200 }}>Total</th></tr>
            </thead>
            <tbody>
              {!loading && data.perMetode.length === 0 && (
                <tr><td colSpan="3" className="text-center text-muted py-3">Belum ada pembayaran lunas pada tanggal ini.</td></tr>
              )}
              {data.perMetode.map((m) => (
                <tr key={m.metode}>
                  <td className="fw-semibold">{m.metode}</td>
                  <td className="text-center">{m.jumlah}</td>
                  <td className="text-end text-nowrap">{rupiah(m.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan="2" className="text-end">TOTAL PENERIMAAN</td>
                <td className="text-end text-nowrap">{rupiah(data.ringkasan.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <h6 className="mb-2">Daftar Transaksi Lunas</h6>
        <div className="table-responsive">
          <table className="report-table">
            <thead>
              <tr><th style={{ width: 36 }}>No</th><th>No. Invoice</th><th>Jam Bayar</th><th>Pasien</th><th>Layanan / Produk</th><th>Metode</th><th className="text-end">Total</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="7" className="text-center text-muted py-4">Memuat data...</td></tr>}
              {!loading && data.transaksi.length === 0 && (
                <tr><td colSpan="7" className="text-center text-muted py-4">Tidak ada transaksi lunas pada tanggal ini.</td></tr>
              )}
              {!loading && data.transaksi.map((t, i) => (
                <tr key={t.id_transaction}>
                  <td className="text-center">{i + 1}</td>
                  <td className="text-nowrap">{t.kode_invoice}</td>
                  <td className="text-nowrap">{formatJam(t.dibayar_pada)}</td>
                  <td>{t.nama_pasien || '-'}</td>
                  <td>{[t.nama_treatment, t.nama_produk ? `${t.nama_produk} (${t.qty_product}x)` : ''].filter(Boolean).join(' + ') || '-'}</td>
                  <td className="text-center"><span className="chip st-success">{t.metode_bayar}</span></td>
                  <td className="text-end text-nowrap">{rupiah(t.total_bayar)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="signature-row">
          <div className="signature-box">
            <div>&nbsp;</div>
            <div>Kasir / Petugas</div>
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
