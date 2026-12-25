import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { getUser } from '../../auth';
import { formatDate, formatMonth, rupiah, statusClass } from '../../utils';

const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)} jt` : n >= 1e3 ? `${Math.round(n / 1e3)} rb` : `${n}`);

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const user = getUser();

  const load = useCallback(async () => {
    setError('');
    try {
      setData((await api.get('/dashboard')).data);
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (error) {
    return (
      <div className="card-clinic empty-state">
        <i className="bi bi-wifi-off" /><p className="mt-2">{error}</p>
        <button className="btn btn-clinic" onClick={load}>Coba Lagi</button>
      </div>
    );
  }
  if (!data) return <div className="text-center py-5"><div className="spinner-border" style={{ color: 'var(--rose)' }} /></div>;

  const { stats, recent, lowStock, byCategory, skincare, monthly } = data;

  // Data grafik kategori: kategori treatment + penjualan skincare
  const catRows = [
    ...byCategory.map((c) => ({ label: c.kategori, value: c.pendapatan, note: `${c.jumlah} transaksi`, gold: false })),
    ...(skincare.pendapatan > 0 ? [{ label: 'Penjualan Skincare', value: skincare.pendapatan, note: `${skincare.jumlah} pcs terjual`, gold: true }] : []),
  ].sort((a, b) => b.value - a.value);
  const catMax = Math.max(1, ...catRows.map((c) => c.value));
  const monthMax = Math.max(1, ...monthly.map((m) => m.pendapatan));

  const cards = [
    { icon: 'bi-stars', label: 'Total Treatment', value: stats.total_treatments, unit: 'Layanan', sub: 'Paket perawatan aktif' },
    { icon: 'bi-droplet-half', label: 'Varian Skincare', value: stats.total_products, unit: 'Produk', sub: stats.low_stock_count ? `${stats.low_stock_count} produk stok menipis` : 'Semua stok aman' },
    { icon: 'bi-calendar2-check', label: 'Total Kunjungan', value: stats.total_transaksi, unit: 'Transaksi', sub: `${stats.selesai} selesai · ${stats.reservasi} reservasi · ${stats.pesanan_aktif} pesanan diproses/dikirim · ${stats.batal} batal${stats.belum_bayar ? ` · ${stats.belum_bayar} belum dibayar` : ''}` },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h3 className="font-serif">Halo, {user?.nama_lengkap?.split(' ')[0]} 👋</h3>
          <p>{stats.janji_hari_ini > 0 ? `Ada ${stats.janji_hari_ini} janji temu hari ini.` : 'Berikut ringkasan performa klinik Anda.'}</p>
        </div>
        <Link to="/admin/transactions" className="btn btn-clinic"><i className="bi bi-plus-lg me-2" />Transaksi Baru</Link>
      </div>

      {/* 4 kartu statistik */}
      <div className="row g-3 mb-4">
        {cards.map((c) => (
          <div className="col-sm-6 col-xl-3" key={c.label}>
            <div className="card-clinic stat-card">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <div className="stat-label">{c.label}</div>
                  <div className="stat-value mt-1">{c.value} <small className="fs-6 fw-normal text-muted">{c.unit}</small></div>
                </div>
                <div className="stat-icon"><i className={`bi ${c.icon}`} /></div>
              </div>
              <div className="stat-sub mt-2">{c.sub}</div>
            </div>
          </div>
        ))}
        <div className="col-sm-6 col-xl-3">
          <div className="card-clinic stat-card highlight">
            <div className="d-flex justify-content-between align-items-start">
              <div>
                <div className="stat-label">Total Pendapatan</div>
                <div className="stat-value mt-1" style={{ fontSize: '1.4rem' }}>{rupiah(stats.omzet)}</div>
              </div>
              <div className="stat-icon"><i className="bi bi-wallet2" /></div>
            </div>
            <div className="stat-sub mt-2">Dari transaksi berstatus Selesai</div>
          </div>
        </div>
      </div>

      {/* Grafik */}
      <div className="row g-3 mb-4">
        <div className="col-lg-7">
          <div className="card-clinic h-100">
            <div className="card-head"><h6><i className="bi bi-bar-chart-line me-2 text-rose" />Pendapatan per Kategori Treatment</h6><span className="chip st-rose">Transaksi Selesai</span></div>
            <div className="card-body-pad">
              {catRows.length === 0 ? (
                <div className="empty-state"><i className="bi bi-bar-chart" /><p className="mt-2 mb-0">Belum ada transaksi selesai.</p></div>
              ) : catRows.map((c) => (
                <div className="hbar-row" key={c.label}>
                  <div className="d-flex justify-content-between mb-1">
                    <span className="fw-semibold">{c.label} <small className="text-muted fw-normal">· {c.note}</small></span>
                    <span className="fw-semibold">{rupiah(c.value)}</span>
                  </div>
                  <div className="hbar-track"><div className={`hbar-fill ${c.gold ? 'gold' : ''}`} style={{ width: `${(c.value / catMax) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="col-lg-5">
          <div className="card-clinic h-100">
            <div className="card-head"><h6><i className="bi bi-graph-up me-2 text-rose" />Tren Pendapatan 6 Bulan</h6></div>
            <div className="card-body-pad">
              <div className="vbar-chart">
                {monthly.map((m) => (
                  <div className="vbar-col" key={m.bulan} title={`${rupiah(m.pendapatan)} · ${m.jumlah} transaksi`}>
                    <span className="vbar-val">{m.pendapatan ? compact(m.pendapatan) : '-'}</span>
                    <div className={`vbar ${m.pendapatan ? '' : 'empty'}`} style={{ height: `${Math.max(2, (m.pendapatan / monthMax) * 100)}%` }} />
                    <span className="vbar-label">{formatMonth(m.bulan)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        {/* 5 transaksi terbaru */}
        <div className="col-xl-8">
          <div className="card-clinic h-100">
            <div className="card-head"><h6><i className="bi bi-clock-history me-2 text-rose" />5 Transaksi / Kunjungan Terbaru</h6><Link to="/admin/transactions" className="small fw-semibold">Lihat semua →</Link></div>
            <div className="table-responsive">
              <table className="table table-clean">
                <thead><tr><th>Invoice</th><th>Tanggal</th><th>Pasien</th><th>Layanan</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>
                  {recent.length === 0 && <tr><td colSpan="6"><div className="empty-state py-4">Belum ada transaksi.</div></td></tr>}
                  {recent.map((t) => (
                    <tr key={t.id_transaction}>
                      <td className="fw-semibold">{t.kode_invoice}</td>
                      <td>{formatDate(t.tanggal_transaksi)}</td>
                      <td>{t.nama_pasien}</td>
                      <td>{t.nama_treatment}{t.nama_produk && <small className="d-block text-muted">+ {t.nama_produk} ({t.qty_product}x)</small>}</td>
                      <td className="fw-semibold">{rupiah(t.total_bayar)}</td>
                      <td><span className={`chip ${statusClass(t.status)}`}>{t.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Stok menipis */}
        <div className="col-xl-4">
          <div className="card-clinic h-100">
            <div className="card-head">
              <h6><i className="bi bi-exclamation-triangle me-2" style={{ color: 'var(--warning)' }} />Stok Skincare Menipis</h6>
              <span className="chip st-warning">≤ {data.lowStockLimit} pcs</span>
            </div>
            <div className="card-body-pad pt-2">
              {lowStock.length === 0 ? (
                <div className="empty-state py-4"><i className="bi bi-check2-circle" style={{ color: 'var(--success)' }} /><p className="mt-2 mb-0">Semua stok produk aman.</p></div>
              ) : lowStock.map((p) => (
                <div key={p.id_product} className="d-flex align-items-center justify-content-between py-2 border-bottom">
                  <div className="me-2">
                    <div className="fw-semibold lh-sm">{p.nama_produk}</div>
                    <small className="text-muted">{p.kategori}</small>
                  </div>
                  <span className={`chip ${p.stok === 0 ? 'st-danger' : 'st-warning'}`}>{p.stok === 0 ? 'Habis' : `${p.stok} pcs`}</span>
                </div>
              ))}
              {lowStock.length > 0 && <Link to="/admin/products?stok=menipis" className="btn btn-soft w-100 mt-3">Kelola Stok</Link>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
