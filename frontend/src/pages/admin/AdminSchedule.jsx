import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import ScheduleEditor from '../../components/ScheduleEditor';
import { useToast } from '../../components/Feedback';
import { addDays, formatDate, rupiah, statusClass, toISODate } from '../../utils';

/** Admin: Agenda harian semua dokter + pengaturan jadwal praktik tiap dokter */
export default function AdminSchedule() {
  const toast = useToast();
  const [tab, setTab] = useState('agenda');
  const [date, setDate] = useState(toISODate());
  const [agenda, setAgenda] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [dokterId, setDokterId] = useState('');

  useEffect(() => {
    let cancelled = false;
    api.get('/admin/agenda', { params: { date } })
      .then((res) => !cancelled && setAgenda(res.data))
      .catch((err) => !cancelled && toast.error(errMsg(err)));
    return () => { cancelled = true; };
  }, [date, toast]);

  useEffect(() => {
    api.get('/users', { params: { role: 'dokter' } }).then((res) => {
      setDoctors(res.data);
      if (res.data.length) setDokterId((cur) => cur || String(res.data[0].id_user));
    }).catch((err) => toast.error(errMsg(err)));
  }, [toast]);

  return (
    <div>
      <div className="page-header">
        <div><h3 className="font-serif">Jadwal &amp; Agenda</h3><p>Pantau booking tiap dokter dan atur jadwal praktik.</p></div>
        <div className="nav-tabs-clinic">
          <button className={tab === 'agenda' ? 'active' : ''} onClick={() => setTab('agenda')}><i className="bi bi-calendar-week me-1" />Agenda Harian</button>
          <button className={tab === 'jadwal' ? 'active' : ''} onClick={() => setTab('jadwal')}><i className="bi bi-clock-history me-1" />Jadwal Praktik Dokter</button>
        </div>
      </div>

      {tab === 'agenda' && (
        <>
          <div className="card-clinic card-body-pad mb-3 d-flex align-items-center gap-2 flex-wrap">
            <button className="btn btn-ghost btn-icon" onClick={() => setDate(addDays(date, -1))} title="Hari sebelumnya"><i className="bi bi-chevron-left" /></button>
            <input type="date" className="form-control" style={{ maxWidth: 180 }} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            <button className="btn btn-ghost btn-icon" onClick={() => setDate(addDays(date, 1))} title="Hari berikutnya"><i className="bi bi-chevron-right" /></button>
            <button className="btn btn-soft" onClick={() => setDate(toISODate())}>Hari ini</button>
            <div className="ms-auto fw-semibold">{agenda ? `${agenda.hari}, ${formatDate(agenda.date, true)}` : ''}</div>
            <Link to="/admin/transactions" className="btn btn-clinic"><i className="bi bi-plus-lg me-1" />Booking Baru</Link>
          </div>

          {!agenda ? <div className="text-center py-5"><span className="spinner-border spinner-border-sm" /></div> : agenda.doctors.length === 0 ? (
            <div className="card-clinic empty-state">Belum ada dokter. Tambahkan di menu Pasien &amp; Dokter.</div>
          ) : (
            <div className="row g-3">
              {agenda.doctors.map((d) => (
                <div className="col-lg-6 col-xl-4" key={d.id_user}>
                  <div className="agenda-col">
                    <div className="agenda-head">
                      <div className="fw-semibold">{d.nama_lengkap}</div>
                      <small className="text-muted">{d.spesialisasi || 'Dokter'}</small>
                      <div className="mt-2 d-flex flex-wrap gap-1">
                        {d.libur ? <span className="chip st-danger"><i className="bi bi-calendar-x" />Libur{d.libur.keterangan ? `: ${d.libur.keterangan}` : ''}</span>
                          : d.blocks.length ? d.blocks.map((b) => <span key={b.mulai} className="chip st-success"><i className="bi bi-clock" />{b.mulai} – {b.selesai}</span>)
                            : <span className="chip st-muted">Tidak praktik</span>}
                        <span className="chip st-rose">{d.bookings.length} booking</span>
                      </div>
                    </div>
                    {d.bookings.length === 0 ? <div className="empty-state py-4 small">Belum ada booking.</div> : d.bookings.map((b) => (
                      <div className="agenda-item" key={b.id_transaction}>
                        <div className="t">{b.jam_mulai ? `${b.jam_mulai}–${b.jam_selesai}` : 'Tanpa jam'}</div>
                        <div className="flex-grow-1">
                          <div className="fw-semibold lh-sm">{b.nama_pasien}</div>
                          <small className="text-muted">{b.nama_treatment}{b.nama_produk ? ` + ${b.nama_produk}` : ''} · {rupiah(b.total_bayar)}</small>
                          <div className="mt-1 d-flex gap-1"><span className={`chip ${statusClass(b.status)}`}>{b.status}</span>{b.sumber === 'online' && <span className="chip st-gold">Online</span>}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'jadwal' && (
        <>
          <div className="card-clinic card-body-pad mb-3 d-flex align-items-center gap-3 flex-wrap">
            <label className="fw-semibold mb-0">Pilih Dokter</label>
            <select className="form-select" style={{ maxWidth: 360 }} value={dokterId} onChange={(e) => setDokterId(e.target.value)}>
              {doctors.map((d) => <option key={d.id_user} value={d.id_user}>{d.nama_lengkap}{d.spesialisasi ? ` — ${d.spesialisasi}` : ''}</option>)}
            </select>
          </div>
          {dokterId ? <ScheduleEditor key={dokterId} base={`/admin/schedule/${dokterId}`} /> : <div className="card-clinic empty-state">Belum ada dokter.</div>}
        </>
      )}
    </div>
  );
}
