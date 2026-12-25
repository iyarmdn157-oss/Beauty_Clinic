import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import { initials } from '../utils';

/**
 * Memilih DOKTER + JAM yang masih kosong untuk treatment & tanggal tertentu.
 * Slot yang sudah dibooking tampil abu-abu dan tidak bisa diklik (anti-bentrok di sisi tampilan;
 * pengecekan final tetap dilakukan backend saat menyimpan).
 *
 *  endpoint   : '/public/availability' (pasien) atau '/admin/availability' (admin)
 *  value      : { dokterId, jam }
 *  onChange   : ({ dokterId, jam, dokter }) => void
 *  refreshKey : naikkan angkanya untuk memuat ulang (mis. setelah booking ditolak karena bentrok)
 *  extraParams: parameter tambahan (mis. { exclude_id } saat admin mengubah jadwal booking itu sendiri)
 */
export default function AvailabilityPicker({ endpoint, treatmentId, date, value, onChange, refreshKey = 0, extraParams }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!treatmentId || !date) { setData(null); return undefined; }
    let cancelled = false;
    setLoading(true);
    setError('');
    api.get(endpoint, { params: { treatment_id: treatmentId, date, ...extraParams } })
      .then((res) => {
        if (cancelled) return;
        setData(res.data);
        // jika pilihan sebelumnya sudah tidak tersedia, kosongkan
        const d = res.data.doctors.find((x) => x.id_dokter === value.dokterId);
        const stillOk = d && d.slots.some((s) => s.jam === value.jam && s.available);
        if (value.jam && !stillOk) onChange({ dokterId: value.dokterId, jam: '', dokter: d || null });
      })
      .catch((err) => !cancelled && setError(errMsg(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, treatmentId, date, refreshKey]);

  if (!treatmentId) return <div className="alert alert-light border mb-0"><i className="bi bi-info-circle me-2" />Pilih treatment terlebih dahulu untuk melihat jam yang tersedia.</div>;
  if (!date) return <div className="alert alert-light border mb-0"><i className="bi bi-info-circle me-2" />Pilih tanggal untuk melihat dokter dan jam yang tersedia.</div>;
  if (loading && !data) return <div className="text-center py-4"><span className="spinner-border spinner-border-sm" /> Memuat jadwal...</div>;
  if (error) return <div className="alert alert-danger mb-0">{error}</div>;
  if (!data) return null;
  if (!data.doctors.length) return <div className="alert alert-warning mb-0">Belum ada dokter yang terdaftar.</div>;

  const selected = data.doctors.find((d) => d.id_dokter === value.dokterId);

  return (
    <div style={{ opacity: loading ? 0.6 : 1 }}>
      <div className="small text-muted mb-2">
        <i className="bi bi-clock me-1" />Durasi treatment <strong>{data.treatment.durasi_menit} menit</strong> · {data.hari}
      </div>
      <div className="row g-2 mb-3">
        {data.doctors.map((d) => (
          <div className="col-md-6" key={d.id_dokter}>
            <button type="button" disabled={d.closed || d.tersedia === 0}
              className={`doc-pick ${value.dokterId === d.id_dokter ? 'selected' : ''}`}
              onClick={() => onChange({ dokterId: d.id_dokter, jam: value.dokterId === d.id_dokter ? value.jam : '', dokter: d })}>
              <span className="avatar doctor">{initials(d.nama_lengkap)}</span>
              <span className="flex-grow-1">
                <span className="d-block fw-semibold lh-sm">{d.nama_lengkap}</span>
                <small className="text-muted">{d.spesialisasi || 'Dokter'}</small>
              </span>
              <span className={`chip ${d.closed ? 'st-muted' : d.tersedia ? 'st-success' : 'st-danger'}`}>
                {d.closed ? 'Tidak praktik' : d.tersedia ? `${d.tersedia} jam` : 'Penuh'}
              </span>
            </button>
            {d.closed && <small className="text-muted d-block mt-1 ms-1">{d.closedReason}</small>}
          </div>
        ))}
      </div>

      {selected && !selected.closed && (
        <>
          <div className="fw-semibold mb-2">Pilih jam — {selected.nama_lengkap}</div>
          <div className="slot-grid">
            {selected.slots.map((s) => (
              <button type="button" key={s.jam} disabled={!s.available} title={s.available ? '' : s.reason}
                className={`slot ${value.jam === s.jam && value.dokterId === selected.id_dokter ? 'selected' : ''}`}
                onClick={() => onChange({ dokterId: selected.id_dokter, jam: s.jam, dokter: selected })}>
                <span>{s.jam}</span><small>{s.available ? `s/d ${s.selesai}` : s.reason}</small>
              </button>
            ))}
          </div>
          <div className="legend mt-3">
            <span><i className="l-free" />Tersedia</span><span><i className="l-sel" />Dipilih</span><span><i className="l-busy" />Sudah dibooking / tidak tersedia</span>
          </div>
        </>
      )}
      {!selected && <small className="text-muted">Pilih salah satu dokter di atas untuk melihat jam kosong.</small>}
    </div>
  );
}
