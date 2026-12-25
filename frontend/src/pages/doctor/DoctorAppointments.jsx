import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../../api';
import AppointmentModal from '../../components/AppointmentModal';
import Pagination, { usePagination } from '../../components/Pagination';
import { useToast } from '../../components/Feedback';
import { formatDate, statusClass, toISODate } from '../../utils';

const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toISODate(d); };

export default function DoctorAppointments() {
  const toast = useToast();
  const [from, setFrom] = useState(toISODate());
  const [to, setTo] = useState(addDays(30));
  const [status, setStatus] = useState('Semua');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows((await api.get('/doctor/appointments', { params: { from, to, status } })).data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [from, to, status, toast]);
  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const arr = rows.filter((r) => !q || [r.nama_pasien, r.nama_treatment, r.kode_invoice].some((v) => (v || '').toLowerCase().includes(q)));
    return arr.sort((a, b) => `${a.tanggal_transaksi}${a.jam_mulai}`.localeCompare(`${b.tanggal_transaksi}${b.jam_mulai}`));
  }, [rows, search]);
  const { pageItems, resetPage, pagerProps } = usePagination(list, 10);
  useEffect(() => { resetPage(); }, [from, to, status, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const preset = (a, b) => { setFrom(a); setTo(b); };

  return (
    <div>
      <div className="page-header"><div><h3 className="font-serif">Janji Temu</h3><p>Daftar pasien yang sudah booking dengan Anda.</p></div></div>
      <div className="card-clinic">
        <div className="filter-bar align-items-end">
          <div><label className="form-label">Dari</label><input type="date" className="form-control" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><label className="form-label">Sampai</label><input type="date" className="form-control" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div><label className="form-label">Status</label>
            <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}><option>Semua</option><option>Reservasi</option><option>Selesai</option><option>Batal</option></select>
          </div>
          <div className="grow"><label className="form-label">Cari</label><div className="input-icon"><i className="bi bi-search" /><input className="form-control" placeholder="Nama pasien / treatment..." value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
        </div>
        <div className="d-flex gap-2 flex-wrap px-3 py-2 border-bottom align-items-center">
          <small className="text-muted">Cepat:</small>
          <button className="btn btn-soft btn-sm" onClick={() => preset(toISODate(), toISODate())}>Hari ini</button>
          <button className="btn btn-soft btn-sm" onClick={() => preset(toISODate(), addDays(7))}>7 hari</button>
          <button className="btn btn-soft btn-sm" onClick={() => preset(toISODate(), addDays(30))}>30 hari</button>
          <button className="btn btn-soft btn-sm" onClick={() => preset(addDays(-30), toISODate())}>30 hari lalu</button>
        </div>
        <div className="table-responsive">
          <table className="table table-clean">
            <thead><tr><th>Tanggal</th><th>Jam</th><th>Pasien</th><th>Treatment</th><th>Status</th><th className="text-end">Aksi</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat...</td></tr>}
              {!loading && list.length === 0 && <tr><td colSpan="6"><div className="empty-state"><i className="bi bi-calendar-x" /><p className="mt-2 mb-0">Tidak ada janji temu pada filter ini.</p></div></td></tr>}
              {!loading && pageItems.map((a) => (
                <tr key={a.id_transaction}>
                  <td className="text-nowrap fw-semibold">{formatDate(a.tanggal_transaksi)}</td>
                  <td className="text-nowrap">{a.jam_mulai ? `${a.jam_mulai} – ${a.jam_selesai}` : '-'}</td>
                  <td><div className="fw-semibold">{a.nama_pasien}</div><small className="text-muted">{a.hp_pasien}</small></td>
                  <td>{a.nama_treatment}{a.nama_produk && <small className="d-block text-muted">+ {a.nama_produk}</small>}</td>
                  <td><span className={`chip ${statusClass(a.status)}`}>{a.status}</span></td>
                  <td className="text-end"><button className="btn btn-sm btn-soft" onClick={() => setSelected(a)}>{a.status === 'Reservasi' ? 'Tangani' : 'Detail'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination {...pagerProps} />
      </div>
      <AppointmentModal appt={selected} onClose={() => setSelected(null)} onSaved={load} />
    </div>
  );
}
