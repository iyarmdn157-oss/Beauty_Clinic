import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api, { errMsg } from '../../api';
import InvoiceModal from '../../components/Invoice';
import { useToast } from '../../components/Feedback';
import { CLINIC } from '../../config';
import { formatDate, payClass, rupiah, statusClass, toISODate } from '../../utils';

const besok = () => { const d = new Date(); d.setDate(d.getDate() + 1); return toISODate(d); };

/** Tautan WhatsApp berisi pesan pengingat yang sudah jadi */
function linkPengingat(t) {
  let hp = String(t.hp_pasien || '').replace(/\D/g, '');
  if (hp.startsWith('0')) hp = `62${hp.slice(1)}`;
  const pesan = [
    `Halo Kak ${t.nama_pasien} ✨`,
    `Kami dari *${CLINIC.nama}*, mau mengingatkan jadwal treatment Kakak *BESOK* ya.`,
    '',
    `📅 Tanggal : ${formatDate(t.tanggal_transaksi, true)}`,
    `⏰ Jam : ${t.jam_mulai} WIB`,
    `💆 Treatment : ${t.nama_treatment}`,
    `👩‍⚕️ Dokter : ${t.nama_dokter}`,
    `💳 Pembayaran : ${t.status_bayar}${t.status_bayar === 'Lunas' ? '' : ` (${rupiah(t.total_bayar)})`}`,
    '',
    '📌 Mohon datang 10 menit lebih awal.',
    '📌 Bila berhalangan, mohon kabari kami.',
    '',
    'Terima kasih Kak, sampai jumpa di klinik 😊',
  ].join('\n');
  return `https://api.whatsapp.com/send?phone=${hp}&text=${encodeURIComponent(pesan)}`;
}

/** Resepsionis: melihat pasien yang datang, dokternya, jamnya, dan sudah bayar atau belum */
export default function Kunjungan() {
  const toast = useToast();
  const halamanBayar = useLocation().pathname.startsWith('/admin') ? '/admin/kasir' : '/kasir/pembayaran';
  const [date, setDate] = useState(toISODate());
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState(null);

  const load = useCallback(async () => {
    try {
      setRows((await api.get('/kasir/kunjungan', { params: { date, q } })).data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [date, q, toast]);
  const tandai = async (t) => {
    try {
      await api.post(`/kasir/ingatkan/${t.id_transaction}`);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  const modeBesok = !q && date === besok();
  const belum = rows.filter((t) => t.status === 'Reservasi' && !t.diingatkan_pada).length;

  useEffect(() => {
    const t = setTimeout(load, 250);
    const ulang = setInterval(load, 30000); // perbarui otomatis, mis. setelah pasien bayar online
    return () => { clearTimeout(t); clearInterval(ulang); };
  }, [load]);

  return (
    <div>
      <div className="page-header">
        <div><h3 className="font-serif">Kunjungan Pasien</h3><p>Cek jadwal dan pembayaran pasien, lalu arahkan ke dokternya.</p></div>
      </div>

      <div className="d-flex gap-2 flex-wrap mb-3">
        <button className={`btn btn-sm ${!q && date === toISODate() ? 'btn-clinic' : 'btn-ghost'}`} onClick={() => { setQ(''); setDate(toISODate()); }}>Hari ini</button>
        <button className={`btn btn-sm ${modeBesok ? 'btn-clinic' : 'btn-ghost'}`} onClick={() => { setQ(''); setDate(besok()); }}><i className="bi bi-bell me-1" />Pengingat Besok (H-1)</button>
      </div>
      {modeBesok && rows.length > 0 && <div className={`alert py-2 small ${belum ? 'alert-warning' : 'alert-success'}`}>{belum ? `${belum} pasien belum diingatkan.` : 'Semua pasien besok sudah diingatkan.'}</div>}

      <div className="card-clinic">
        <div className="filter-bar align-items-center">
          <div className="input-icon grow">
            <i className="bi bi-search" />
            <input className="form-control" autoFocus placeholder="Cari nama, No. HP, atau invoice (semua tanggal)..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <input type="date" className="form-control w-auto" value={date} disabled={!!q} onChange={(e) => setDate(e.target.value || toISODate())} />
          <span className="chip st-rose">{rows.length} kunjungan</span>
        </div>

        <div className="table-responsive">
          <table className="table table-clean">
            <thead><tr><th>Jadwal</th><th>Pasien</th><th>Treatment</th><th>Dokter</th><th>Pembayaran</th><th>Status</th><th className="text-end">Aksi</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan="7" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>}
              {!loading && rows.length === 0 && <tr><td colSpan="7"><div className="empty-state"><i className="bi bi-calendar-x" /><p className="mt-2 mb-0">{q ? 'Tidak ada yang cocok.' : 'Tidak ada kunjungan pada tanggal ini.'}</p></div></td></tr>}
              {rows.map((t) => (
                <tr key={t.id_transaction}>
                  <td><strong>{t.jam_mulai || '-'}</strong><small className="d-block text-muted">{formatDate(t.tanggal_transaksi)}</small></td>
                  <td><span className="fw-semibold">{t.nama_pasien}</span><small className="d-block text-muted">{t.hp_pasien} · {t.kode_invoice}</small></td>
                  <td>{t.nama_treatment}{t.dijadwal_ulang_pada && <span className="chip st-rose ms-1">Jadwal diubah</span>}</td>
                  <td>{t.nama_dokter}</td>
                  <td><span className={`chip ${payClass(t.status_bayar)}`}>{t.status_bayar}</span><small className="d-block text-muted">{t.metode_bayar} · {rupiah(t.total_bayar)}</small></td>
                  <td><span className={`chip ${statusClass(t.status)}`}>{t.status}</span></td>
                  <td className="text-end text-nowrap">
                    {t.tanggal_transaksi.slice(0, 10) === besok() && t.status === 'Reservasi' && (
                      <a className={`btn btn-sm me-2 ${t.diingatkan_pada ? 'btn-ghost' : 'btn-soft'}`} href={linkPengingat(t)} target="_blank" rel="noreferrer" onClick={() => tandai(t)}>
                        <i className="bi bi-whatsapp me-1" />{t.diingatkan_pada ? 'Sudah diingatkan' : 'Ingatkan'}
                      </a>
                    )}
                    {t.status_bayar !== 'Lunas' && <Link className="btn btn-sm btn-clinic me-2" to={`${halamanBayar}?q=${encodeURIComponent(t.kode_invoice)}`}>Terima Bayar</Link>}
                    <button className="btn btn-sm btn-ghost" onClick={() => setInvoice(t)} title="Cetak struk"><i className="bi bi-printer" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <InvoiceModal trx={invoice} onClose={() => setInvoice(null)} />
    </div>
  );
}
