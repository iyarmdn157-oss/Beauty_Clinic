import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useToast } from '../../components/Feedback';
import { formatDate } from '../../utils';

function waUrl(noHp, nama, tgl) {
  let digits = String(noHp || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  const pesan = encodeURIComponent(`Halo ${nama}, ini pengingat jadwal kontrol Anda di Aesthetic Beauty Clinic pada tanggal ${formatDate(tgl, true)}. Silakan balas pesan ini jika ingin reservasi ulang.`);
  return `https://wa.me/${digits}?text=${pesan}`;
}

export default function JadwalKontrol() {
  const toast = useToast();
  const [rentang, setRentang] = useState('7');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState(null);

  const load = useCallback(async (r) => {
    setLoading(true);
    try {
      const res = await api.get('/followup', { params: { rentang: r } });
      setRows(res.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(rentang); }, [rentang, load]);

  const ingatkan = async (row) => {
    setSendingId(row.id_transaction);
    try {
      const res = await api.post(`/followup/${row.id_transaction}/ingatkan`);
      toast.success(res.data.message);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h3 className="font-serif">Jadwal Kontrol Pasien</h3>
          <p>Daftar pasien yang memiliki jadwal kontrol dari rekam perawatan dokter.</p>
        </div>
        <button className="btn btn-clinic" onClick={() => load(rentang)} disabled={loading}>
          <i className="bi bi-arrow-clockwise me-2" />Muat Ulang
        </button>
      </div>

      <div className="card-clinic">
        <div className="filter-bar align-items-center">
          <div className="nav-tabs-clinic">
            <button className={rentang === '7' ? 'active' : ''} onClick={() => setRentang('7')}>7 Hari ke Depan</button>
            <button className={rentang === '30' ? 'active' : ''} onClick={() => setRentang('30')}>30 Hari ke Depan</button>
            <button className={rentang === 'terlewat' ? 'active' : ''} onClick={() => setRentang('terlewat')}>Terlewat</button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-clean">
            <thead>
              <tr>
                <th>Tgl Kontrol</th>
                <th>Pasien</th>
                <th>Treatment &amp; Dokter</th>
                <th>Anjuran</th>
                <th className="text-end">Pengingat</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan="5" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan="5">
                    <div className="empty-state">
                      <i className="bi bi-calendar2-check" />
                      <p className="mt-2 mb-0">Tidak ada jadwal kontrol pada rentang ini.</p>
                    </div>
                  </td>
                </tr>
              )}
              {!loading && rows.map((r) => (
                <tr key={r.id_transaction}>
                  <td className="text-nowrap">
                    <span className={`chip ${rentang === 'terlewat' ? 'st-danger' : 'st-warning'}`}>
                      {formatDate(r.kontrol_berikutnya)}
                    </span>
                    <div className="small text-muted mt-1">{r.kode_invoice}</div>
                  </td>
                  <td>
                    <div className="fw-semibold">{r.nama_pasien}</div>
                    <small className="text-muted">{r.no_hp || '-'}</small>
                  </td>
                  <td>
                    <div>{r.nama_treatment || '-'}</div>
                    <small className="text-muted">{r.nama_dokter || '-'}</small>
                  </td>
                  <td style={{ maxWidth: 260 }}><small>{r.anjuran || r.keluhan || '-'}</small></td>
                  <td className="text-end text-nowrap">
                    {r.no_hp && (
                      <a
                        href={waUrl(r.no_hp, r.nama_pasien, r.kontrol_berikutnya)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-soft btn-sm me-2"
                      >
                        <i className="bi bi-whatsapp me-1" />WA
                      </a>
                    )}
                    <button
                      className="btn btn-clinic btn-sm"
                      disabled={sendingId === r.id_transaction}
                      onClick={() => ingatkan(r)}
                    >
                      <i className="bi bi-bell me-1" />{sendingId === r.id_transaction ? 'Mengirim...' : 'Notif'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
