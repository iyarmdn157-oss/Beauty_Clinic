import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useToast } from '../../components/Feedback';
import { toISODate } from '../../utils';

function formatWaktu(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  const tgl = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `${tgl}, ${jam}`;
}

function aksiClass(aksi = '') {
  const s = aksi.toLowerCase();
  if (s.startsWith('tambah')) return 'st-success';
  if (s.startsWith('ubah')) return 'st-warning';
  if (s.startsWith('hapus')) return 'st-danger';
  return 'st-muted';
}

export default function LogAktivitas() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const res = await api.get('/admin/log', { params: q.trim() ? { q: q.trim() } : {} });
      setRows(res.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = setTimeout(() => { load(search); }, 250);
    return () => clearTimeout(timer);
  }, [search, load]);

  const unduhExcel = () => {
    const sel = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const baris = [
      ['No', 'Waktu', 'Pengguna', 'Aksi', 'Keterangan'],
      ...rows.map((r, i) => [i + 1, formatWaktu(r.waktu), r.nama_user || `User #${r.id_user ?? '-'}`, r.aksi, r.keterangan || '']),
    ];
    const isi = `sep=;\r\n${baris.map((b) => b.map(sel).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([`\ufeff${isi}`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `log-aktivitas-${toISODate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h3 className="font-serif">Log Aktivitas</h3>
          <p>Menampilkan 50 riwayat aktivitas admin terbaru.</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <button className="btn btn-soft" onClick={unduhExcel} disabled={loading || rows.length === 0}>
            <i className="bi bi-file-earmark-excel me-2" />Unduh Excel
          </button>
          <button className="btn btn-clinic" onClick={() => load(search)} disabled={loading}>
            <i className="bi bi-arrow-clockwise me-2" />Muat Ulang
          </button>
        </div>
      </div>

      <div className="card-clinic">
        <div className="filter-bar">
          <div className="input-icon grow">
            <i className="bi bi-search" />
            <input
              className="form-control"
              placeholder="Cari pengguna, aksi, atau keterangan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {search && (
            <button className="btn btn-ghost" onClick={() => setSearch('')}>
              <i className="bi bi-x-circle me-1" />Reset
            </button>
          )}
        </div>

        <div className="table-responsive">
          <table className="table table-clean">
            <thead>
              <tr>
                <th style={{ width: 190 }}>Waktu</th>
                <th style={{ width: 190 }}>Pengguna</th>
                <th style={{ width: 190 }}>Aksi</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan="4" className="text-center py-5">
                    <span className="spinner-border spinner-border-sm" /> Memuat data...
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan="4">
                    <div className="empty-state">
                      <i className="bi bi-clock-history" />
                      <p className="mt-2 mb-0">
                        {search ? 'Tidak ada log aktivitas yang cocok dengan pencarian.' : 'Belum ada riwayat aktivitas.'}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
              {!loading && rows.map((r) => (
                <tr key={r.id_log}>
                  <td className="text-nowrap text-muted">{formatWaktu(r.waktu)}</td>
                  <td className="fw-semibold">{r.nama_user || `User #${r.id_user ?? '-'}`}</td>
                  <td><span className={`chip ${aksiClass(r.aksi)}`}>{r.aksi}</span></td>
                  <td>{r.keterangan || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
