import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import { useConfirm, useToast } from './Feedback';
import { DAYS, DAY_ORDER, formatDate, toISODate } from '../utils';

const defaultDays = () => Object.fromEntries(DAY_ORDER.map((h) => [h, { aktif: false, mulai: '09:00', selesai: '17:00' }]));

/**
 * Editor jadwal praktik mingguan + hari libur.
 * base = '/doctor/schedule' (dokter sendiri) atau `/admin/schedule/${id}` (admin untuk dokter tertentu)
 */
export default function ScheduleEditor({ base }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [days, setDays] = useState(defaultDays());
  const [libur, setLibur] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lTanggal, setLTanggal] = useState('');
  const [lKet, setLKet] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(base);
      const d = defaultDays();
      data.jadwal.forEach((j) => { d[j.hari] = { aktif: true, mulai: j.jam_mulai, selesai: j.jam_selesai }; });
      setDays(d);
      setLibur(data.libur);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [base, toast]);
  useEffect(() => { setLoading(true); load(); }, [load]);

  const set = (hari, patch) => setDays((d) => ({ ...d, [hari]: { ...d[hari], ...patch } }));

  const save = async () => {
    for (const h of DAY_ORDER) {
      if (days[h].aktif && days[h].mulai >= days[h].selesai) { toast.error(`Jam selesai hari ${DAYS[h]} harus setelah jam mulai.`); return; }
    }
    setSaving(true);
    try {
      const jadwal = DAY_ORDER.filter((h) => days[h].aktif).map((h) => ({ hari: h, jam_mulai: days[h].mulai, jam_selesai: days[h].selesai }));
      const { data } = await api.put(base, { jadwal });
      toast.success('Jadwal praktik berhasil disimpan.');
      if (data.conflicts > 0) toast.warning(`${data.conflicts} booking mendatang berada di luar jadwal baru. Mohon hubungi pasien atau jadwalkan ulang.`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const addLibur = async (e) => {
    e.preventDefault();
    try {
      await api.post(`${base}/libur`, { tanggal: lTanggal, keterangan: lKet });
      toast.success('Hari libur ditambahkan. Jam pada tanggal itu tidak bisa dibooking.');
      setLTanggal(''); setLKet('');
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  const delLibur = async (l) => {
    if (!(await confirm({ title: 'Hapus Hari Libur', message: `Hapus libur tanggal ${formatDate(l.tanggal, true)}? Jam praktik pada tanggal itu akan bisa dibooking kembali.`, confirmText: 'Ya, Hapus' }))) return;
    try {
      await api.delete(`${base}/libur/${l.id_libur}`);
      toast.success('Hari libur dihapus.');
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  if (loading) return <div className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat jadwal...</div>;

  return (
    <div className="row g-3">
      <div className="col-lg-7">
        <div className="card-clinic">
          <div className="card-head"><h6><i className="bi bi-clock-history me-2 text-rose" />Jam Praktik Mingguan</h6></div>
          <div className="card-body-pad">
            {DAY_ORDER.map((h) => (
              <div className="sched-row" key={h}>
                <div className="form-check form-switch">
                  <input className="form-check-input" type="checkbox" id={`day-${h}`} checked={days[h].aktif} onChange={(e) => set(h, { aktif: e.target.checked })} />
                  <label className="form-check-label fw-semibold" htmlFor={`day-${h}`}>{DAYS[h]}</label>
                </div>
                {days[h].aktif ? (
                  <div className="times">
                    <input type="time" step="1800" className="form-control form-control-sm" value={days[h].mulai} onChange={(e) => set(h, { mulai: e.target.value })} />
                    <span className="text-muted">sampai</span>
                    <input type="time" step="1800" className="form-control form-control-sm" value={days[h].selesai} onChange={(e) => set(h, { selesai: e.target.value })} />
                  </div>
                ) : <span className="text-muted">Libur / tidak praktik</span>}
              </div>
            ))}
            <button className="btn btn-clinic mt-3" onClick={save} disabled={saving}>{saving ? 'Menyimpan...' : <><i className="bi bi-check2-circle me-2" />Simpan Jadwal</>}</button>
            <div className="small text-muted mt-3"><i className="bi bi-info-circle me-1" />Pasien hanya bisa booking pada jam praktik di atas. Booking yang sudah ada tidak dihapus otomatis.</div>
          </div>
        </div>
      </div>

      <div className="col-lg-5">
        <div className="card-clinic">
          <div className="card-head"><h6><i className="bi bi-calendar-x me-2 text-rose" />Hari Libur / Cuti</h6></div>
          <div className="card-body-pad">
            <form onSubmit={addLibur} className="row g-2 mb-3">
              <div className="col-12"><label className="form-label">Tanggal</label><input type="date" className="form-control" min={toISODate()} value={lTanggal} onChange={(e) => setLTanggal(e.target.value)} required /></div>
              <div className="col-12"><label className="form-label">Keterangan <span className="text-muted fw-normal">(opsional)</span></label><input className="form-control" placeholder="cth: Seminar, cuti" value={lKet} onChange={(e) => setLKet(e.target.value)} maxLength={150} /></div>
              <div className="col-12"><button className="btn btn-soft w-100"><i className="bi bi-plus-lg me-1" />Tandai Libur</button></div>
            </form>
            {libur.length === 0 ? <div className="text-muted small text-center py-3">Tidak ada hari libur terjadwal.</div> : libur.map((l) => (
              <div key={l.id_libur} className="d-flex justify-content-between align-items-center py-2 border-top">
                <div><div className="fw-semibold">{formatDate(l.tanggal, true)}</div><small className="text-muted">{l.keterangan || 'Libur'}</small></div>
                <button className="btn btn-icon del" onClick={() => delLibur(l)} title="Hapus"><i className="bi bi-trash3" /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
