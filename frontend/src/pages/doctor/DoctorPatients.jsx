import { useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../../api';
import Modal from '../../components/Modal';
import Pagination, { usePagination } from '../../components/Pagination';
import { useToast } from '../../components/Feedback';
import { useFetch } from '../../hooks';
import { formatDate, initials, statusClass, rupiah } from '../../utils';

export default function DoctorPatients() {
  const toast = useToast();
  const { data, loading } = useFetch('/doctor/patients');
  const [search, setSearch] = useState('');
  const [sel, setSel] = useState(null);
  const [history, setHistory] = useState(null);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data || []).filter((p) => !q || [p.nama_lengkap, p.no_hp, p.email].some((v) => (v || '').toLowerCase().includes(q)));
  }, [data, search]);
  const { pageItems, resetPage, pagerProps } = usePagination(list, 10);
  useEffect(() => { resetPage(); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = async (p) => {
    setSel(p); setHistory(null);
    try { setHistory((await api.get(`/doctor/patients/${p.id_user}/history`)).data); }
    catch (err) { toast.error(errMsg(err)); setHistory([]); }
  };

  return (
    <div>
      <div className="page-header"><div><h3 className="font-serif">Pasien Saya</h3><p>Pasien yang pernah atau akan Anda tangani, beserta riwayat perawatannya.</p></div></div>
      <div className="card-clinic">
        <div className="filter-bar"><div className="input-icon grow"><i className="bi bi-search" /><input className="form-control" placeholder="Cari nama, email, atau no. HP..." value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
        <div className="table-responsive">
          <table className="table table-clean">
            <thead><tr><th>Pasien</th><th>Kontak</th><th>Kunjungan</th><th>Terakhir</th><th>Janji Berikutnya</th><th className="text-end">Riwayat</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat...</td></tr>}
              {!loading && list.length === 0 && <tr><td colSpan="6"><div className="empty-state"><i className="bi bi-people" /><p className="mt-2 mb-0">Belum ada pasien.</p></div></td></tr>}
              {pageItems.map((p) => (
                <tr key={p.id_user}>
                  <td><div className="d-flex align-items-center gap-2"><span className="avatar">{initials(p.nama_lengkap)}</span><span className="fw-semibold">{p.nama_lengkap}</span></div></td>
                  <td><div>{p.email}</div><small className="text-muted"><i className="bi bi-telephone me-1" />{p.no_hp || '-'}</small></td>
                  <td><span className="chip st-rose">{p.total_kunjungan}x</span></td>
                  <td>{p.kunjungan_terakhir ? formatDate(p.kunjungan_terakhir) : <span className="text-muted">-</span>}</td>
                  <td>{p.janji_berikutnya ? <span className="chip st-warning">{formatDate(p.janji_berikutnya)}</span> : <span className="text-muted">-</span>}</td>
                  <td className="text-end"><button className="btn btn-sm btn-soft" onClick={() => open(p)}>Lihat</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination {...pagerProps} />
      </div>

      <Modal open={!!sel} size="lg" title={`Riwayat — ${sel?.nama_lengkap || ''}`} onClose={() => setSel(null)} footer={<button className="btn btn-ghost" onClick={() => setSel(null)}>Tutup</button>}>
        {!history ? <div className="text-center py-4"><span className="spinner-border spinner-border-sm" /></div> : history.length === 0 ? <div className="text-muted text-center">Belum ada riwayat.</div> : history.map((h) => (
          <div key={h.id_transaction} className="border rounded p-3 mb-2">
            <div className="d-flex justify-content-between flex-wrap gap-1">
              <strong>{h.nama_treatment}</strong><span className={`chip ${statusClass(h.status)}`}>{h.status}</span>
            </div>
            <div className="small text-muted">{formatDate(h.tanggal_transaksi, true)}{h.jam_mulai ? `, ${h.jam_mulai}` : ''} · {rupiah(h.total_bayar)}{h.nama_produk ? ` · ${h.nama_produk} (${h.qty_product}x)` : ''}</div>
            {h.catatan && <div className="small mt-2"><strong>Keluhan pasien:</strong> {h.catatan}</div>}
            {h.catatan_dokter && <div className="small mt-1 p-2 rounded" style={{ background: 'var(--blush-soft)' }}><strong>Catatan dokter:</strong> {h.catatan_dokter}</div>}
          </div>
        ))}
      </Modal>
    </div>
  );
}
