import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../../hooks';
import { getUser } from '../../auth';
import AppointmentModal from '../../components/AppointmentModal';
import { ErrorBlock, LoadingBlock } from '../../components/Cards';
import { DAYS, DAY_ORDER, formatDate, statusClass } from '../../utils';

export default function DoctorDashboard() {
  const user = getUser();
  const { data, loading, error, reload } = useFetch('/doctor/dashboard');
  const [selected, setSelected] = useState(null);

  if (loading && !data) return <LoadingBlock />;
  if (error) return <ErrorBlock message={error} onRetry={reload} />;

  const { stats, todayList, upcoming, jadwal, libur } = data;
  const cards = [
    { icon: 'bi-calendar-day', label: 'Pasien Hari Ini', value: stats.hari_ini, sub: `${stats.menunggu_hari_ini} masih menunggu`, hl: true },
    { icon: 'bi-calendar-week', label: '7 Hari ke Depan', value: stats.tujuh_hari, sub: 'Janji berstatus reservasi' },
    { icon: 'bi-people', label: 'Total Pasien', value: stats.total_pasien, sub: 'Pasien yang pernah/akan ditangani' },
    { icon: 'bi-check2-circle', label: 'Selesai Bulan Ini', value: stats.selesai_bulan_ini, sub: 'Treatment yang sudah dikerjakan' },
  ];
  const jadwalMap = Object.fromEntries(jadwal.map((j) => [j.hari, j]));

  return (
    <div>
      <div className="page-header">
        <div>
          <h3 className="font-serif">Halo, {user?.nama_lengkap}</h3>
          <p>{stats.hari_ini > 0 ? `Anda memiliki ${stats.hari_ini} pasien hari ini.` : 'Tidak ada pasien terjadwal hari ini.'}</p>
        </div>
        <Link to="/dokter/jadwal" className="btn btn-soft"><i className="bi bi-clock-history me-2" />Atur Jadwal Praktik</Link>
      </div>

      <div className="row g-3 mb-4">
        {cards.map((c) => (
          <div className="col-sm-6 col-xl-3" key={c.label}>
            <div className={`card-clinic stat-card ${c.hl ? 'highlight' : ''}`}>
              <div className="d-flex justify-content-between align-items-start">
                <div><div className="stat-label">{c.label}</div><div className="stat-value mt-1">{c.value}</div></div>
                <div className="stat-icon"><i className={`bi ${c.icon}`} /></div>
              </div>
              <div className="stat-sub mt-2">{c.sub}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-xl-8">
          <div className="card-clinic mb-3">
            <div className="card-head"><h6><i className="bi bi-clipboard2-pulse me-2 text-rose" />Pasien Hari Ini · {formatDate(data.today, true)}</h6><Link to="/dokter/janji" className="small fw-semibold">Semua janji →</Link></div>
            {todayList.length === 0 ? (
              <div className="empty-state"><i className="bi bi-cup-hot" /><p className="mt-2 mb-0">Belum ada pasien hari ini. Nikmati waktu Anda!</p></div>
            ) : todayList.map((a) => (
              <div className={`appt-card ${a.status === 'Selesai' ? 'done' : ''}`} key={a.id_transaction}>
                <div className="appt-time"><strong>{a.jam_mulai || '--:--'}</strong><small>s/d {a.jam_selesai || '--:--'}</small></div>
                <div className="flex-grow-1">
                  <div className="fw-semibold">{a.nama_pasien}</div>
                  <div className="small text-muted">{a.nama_treatment}{a.nama_produk ? ` + ${a.nama_produk}` : ''}</div>
                  {a.catatan && <div className="small mt-1"><i className="bi bi-chat-left-text me-1 text-rose" />{a.catatan}</div>}
                </div>
                <span className={`chip ${statusClass(a.status)}`}>{a.status}</span>
                <button className="btn btn-sm btn-soft" onClick={() => setSelected(a)}>{a.status === 'Reservasi' ? 'Tangani' : 'Detail'}</button>
              </div>
            ))}
          </div>

          <div className="card-clinic">
            <div className="card-head"><h6><i className="bi bi-calendar-event me-2 text-rose" />Janji Mendatang</h6></div>
            {upcoming.length === 0 ? <div className="empty-state py-4">Belum ada janji mendatang.</div> : upcoming.map((a) => (
              <div className="appt-card" key={a.id_transaction}>
                <div className="appt-time"><strong>{a.jam_mulai || '--:--'}</strong><small>{formatDate(a.tanggal_transaksi)}</small></div>
                <div className="flex-grow-1"><div className="fw-semibold">{a.nama_pasien}</div><div className="small text-muted">{a.nama_treatment}</div></div>
                <button className="btn btn-sm btn-ghost" onClick={() => setSelected(a)}>Detail</button>
              </div>
            ))}
          </div>
        </div>

        <div className="col-xl-4">
          <div className="card-clinic mb-3">
            <div className="card-head"><h6><i className="bi bi-clock-history me-2 text-rose" />Jadwal Praktik Saya</h6></div>
            <div className="card-body-pad pt-2">
              {DAY_ORDER.map((h) => (
                <div key={h} className="d-flex justify-content-between py-2 border-bottom">
                  <span>{DAYS[h]}</span>
                  {jadwalMap[h] ? <strong className="small">{jadwalMap[h].jam_mulai} – {jadwalMap[h].jam_selesai}</strong> : <span className="text-muted small">Libur</span>}
                </div>
              ))}
            </div>
          </div>
          <div className="card-clinic">
            <div className="card-head"><h6><i className="bi bi-calendar-x me-2 text-rose" />Libur Mendatang</h6></div>
            <div className="card-body-pad pt-2">
              {libur.length === 0 ? <div className="text-muted small">Tidak ada libur terjadwal.</div> : libur.slice(0, 5).map((l) => (
                <div key={l.id_libur} className="py-1"><strong className="small">{formatDate(l.tanggal, true)}</strong><div className="small text-muted">{l.keterangan || 'Libur'}</div></div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <AppointmentModal appt={selected} onClose={() => setSelected(null)} onSaved={reload} />
    </div>
  );
}
