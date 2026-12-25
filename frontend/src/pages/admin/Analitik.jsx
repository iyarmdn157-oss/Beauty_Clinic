import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Bintang from '../../components/Bintang';
import { useToast } from '../../components/Feedback';
import { formatMonth, rupiah } from '../../utils';

/** Daftar batang horizontal sederhana (memakai gaya yang sudah ada) */
function Batang({ rows, satuan = 'x', kosong = 'Belum ada data.' }) {
  if (!rows.length) return <div className="text-muted small">{kosong}</div>;
  const maks = Math.max(...rows.map((r) => Number(r.jumlah)), 1);
  return rows.map((r) => (
    <div className="hbar-row" key={r.nama}>
      <div className="d-flex justify-content-between mb-1"><span className="fw-semibold">{r.nama}</span><span>{Number(r.jumlah)} {satuan}</span></div>
      <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(Number(r.jumlah) / maks) * 100}%` }} /></div>
    </div>
  ));
}

const Kartu = ({ judul, children, col = 'col-lg-6' }) => (
  <div className={col}><div className="card-clinic h-100"><div className="card-head"><h6>{judul}</h6></div><div className="card-body-pad">{children}</div></div></div>
);

export default function Analitik() {
  const toast = useToast();
  const [d, setD] = useState(null);
  useEffect(() => { api.get('/admin/analitik').then((r) => setD(r.data)).catch((e) => toast.error(errMsg(e))); }, [toast]);
  if (!d) return <div className="text-center py-5"><div className="spinner-border" style={{ color: 'var(--rose)' }} /></div>;

  const maksP = Math.max(...d.pasien.map((p) => p.transaksi), 1);
  return (
    <div className="row g-3">
      <Kartu judul="Treatment terlaris" col="col-lg-6">
        <Batang rows={d.terlaris} satuan="booking" />
      </Kartu>
      <Kartu judul="Skincare terlaris">
        <Batang rows={d.produk} satuan="pcs" />
      </Kartu>
      <Kartu judul="Pasien & transaksi 6 bulan terakhir">
        {d.pasien.length === 0 ? <div className="text-muted small">Belum ada data.</div> : (
          <div className="vbar-chart">
            {d.pasien.map((p) => (
              <div className="vbar-col" key={p.bulan} title={`${p.pasien} pasien · ${p.transaksi} transaksi`}>
                <span className="vbar-val">{p.pasien} psn</span>
                <div className="vbar" style={{ height: `${Math.max(2, (p.transaksi / maksP) * 100)}%` }} />
                <span className="vbar-label">{formatMonth(p.bulan)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="small text-muted mt-2">Tinggi batang = jumlah transaksi.</div>
      </Kartu>
      <Kartu judul="Jam paling ramai">
        <Batang rows={d.jam.map((j) => ({ nama: `${String(j.jam).padStart(2, '0')}:00`, jumlah: j.jumlah }))} satuan="booking" />
      </Kartu>
      <Kartu judul="Booking per dokter">
        <Batang rows={d.dokter} satuan="booking" />
      </Kartu>
      <Kartu judul="Promo, poin & ulasan">
        <div className="summary-line"><span className="text-muted">Transaksi pakai voucher</span><strong>{d.promo.pakai_voucher}</strong></div>
        <div className="summary-line"><span className="text-muted">Total potongan diberikan</span><strong>{rupiah(d.promo.total_diskon)}</strong></div>
        <div className="summary-line"><span className="text-muted">Poin yang dipakai</span><strong>{d.promo.poin_dipakai}</strong></div>
        <div className="summary-line"><span className="text-muted">Ulasan pasien</span><strong>{d.ulasan.jumlah ? <><Bintang nilai={d.ulasan.rata} /> {d.ulasan.rata} ({d.ulasan.jumlah})</> : 'Belum ada'}</strong></div>
      </Kartu>
    </div>
  );
}
