import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { errMsg } from '../../api';
import Modal from '../../components/Modal';
import Pagination, { usePagination } from '../../components/Pagination';
import { useConfirm, useToast } from '../../components/Feedback';
import { initials } from '../../utils';

const EMPTY = { nama_lengkap: '', email: '', no_hp: '', alamat: '', spesialisasi: '', password: '' };

export default function Users() {
  const toast = useToast();
  const confirm = useConfirm();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('pasien');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers((await api.get('/users')).data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const count = (role) => users.filter((u) => u.role === role).length;
  const isDokter = tab === 'dokter';
  const isKasir = tab === 'kasir';
  const label = isDokter ? 'Dokter' : isKasir ? 'Kasir' : 'Pasien';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => u.role === tab && (!q || [u.nama_lengkap, u.email, u.no_hp, u.spesialisasi, u.alamat].some((v) => (v || '').toLowerCase().includes(q))));
  }, [users, tab, search]);

  const { pageItems, offset, resetPage, pagerProps } = usePagination(filtered, 8);
  useEffect(() => { resetPage(); }, [tab, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const openAdd = () => { setEditId(null); setForm(EMPTY); setModal(true); };
  const openEdit = (u) => {
    setEditId(u.id_user);
    setForm({ nama_lengkap: u.nama_lengkap, email: u.email, no_hp: u.no_hp || '', alamat: u.alamat || '', spesialisasi: u.spesialisasi || '', password: '' });
    setModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, role: tab };
      if (editId) await api.put(`/users/${editId}`, payload);
      else await api.post('/users', payload);
      toast.success(`Data ${label.toLowerCase()} berhasil ${editId ? 'diperbarui' : 'ditambahkan'}.`);
      setModal(false);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u) => {
    if (!(await confirm({ title: `Hapus ${label}`, message: `Hapus data ${label.toLowerCase()} "${u.nama_lengkap}"?`, confirmText: 'Ya, Hapus' }))) return;
    try {
      await api.delete(`/users/${u.id_user}`);
      toast.success(`Data ${label.toLowerCase()} berhasil dihapus.`);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div><h3 className="font-serif">Data Pengguna</h3><p>Kelola data pasien, dokter, dan kasir tanpa perlu phpMyAdmin.</p></div>
        <button className="btn btn-clinic" onClick={openAdd}><i className="bi bi-person-plus me-2" />Tambah {label}</button>
      </div>

      <div className="card-clinic">
        <div className="filter-bar align-items-center">
          <div className="nav-tabs-clinic">
            <button className={tab === 'pasien' ? 'active' : ''} onClick={() => setTab('pasien')}><i className="bi bi-person-heart me-1" />Pasien <span className="chip st-rose ms-1">{count('pasien')}</span></button>
            <button className={tab === 'dokter' ? 'active' : ''} onClick={() => setTab('dokter')}><i className="bi bi-heart-pulse me-1" />Dokter <span className="chip st-gold ms-1">{count('dokter')}</span></button>
            <button className={isKasir ? 'active' : ''} onClick={() => setTab('kasir')}><i className="bi bi-cash-stack me-1" />Kasir <span className="chip st-muted ms-1">{count('kasir')}</span></button>
          </div>
          <div className="input-icon grow">
            <i className="bi bi-search" />
            <input className="form-control" placeholder={`Cari ${label.toLowerCase()} (nama, email, no. HP)...`} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-clean">
            <thead><tr><th style={{ width: 60 }}>No</th><th>{label}</th><th>Kontak</th><th>{isDokter ? 'Spesialisasi' : 'Alamat'}</th><th>Kunjungan</th><th className="text-end">Aksi</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat data...</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan="6"><div className="empty-state"><i className="bi bi-people" /><p className="mt-2 mb-0">Belum ada data {label.toLowerCase()}.</p></div></td></tr>}
              {pageItems.map((u, idx) => (
                <tr key={u.id_user}>
                  <td className="text-muted">{offset + idx + 1}</td>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <span className={`avatar ${isDokter ? 'doctor' : ''}`}>{initials(u.nama_lengkap)}</span>
                      <span className="fw-semibold">{u.nama_lengkap}{u.tamu ? <span className="chip st-muted ms-2">Tamu</span> : null}</span>
                    </div>
                  </td>
                  <td><div>{String(u.email).endsWith('@tamu.clinic.local') ? <span className="text-muted">-</span> : u.email}</div><small className="text-muted"><i className="bi bi-telephone me-1" />{u.no_hp || '-'}</small></td>
                  <td>{(isDokter ? u.spesialisasi : u.alamat) || <span className="text-muted">-</span>}</td>
                  <td><span className="chip st-rose">{u.total_kunjungan} {isDokter ? 'tindakan' : 'kunjungan'}</span></td>
                  <td className="text-end text-nowrap">
                    <button className="btn btn-icon edit me-2" onClick={() => openEdit(u)} title="Edit"><i className="bi bi-pencil-square" /></button>
                    <button className="btn btn-icon del" onClick={() => handleDelete(u)} title="Hapus"><i className="bi bi-trash3" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination {...pagerProps} />
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title={`${editId ? 'Edit' : 'Tambah'} ${label}`}
        footer={<><button className="btn btn-ghost" onClick={() => setModal(false)}>Batal</button><button form="form-user" className="btn btn-clinic" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button></>}>
        <form id="form-user" onSubmit={handleSubmit} className="row g-3">
          <div className="col-12">
            <label className="form-label">Nama Lengkap</label>
            <input className="form-control" value={form.nama_lengkap} onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })} required />
          </div>
          <div className="col-md-7">
            <label className="form-label">Email</label>
            <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div className="col-md-5">
            <label className="form-label">No. HP</label>
            <input className="form-control" value={form.no_hp} onChange={(e) => setForm({ ...form, no_hp: e.target.value })} placeholder="08xxxxxxxxxx" />
          </div>
          {isDokter ? (
            <div className="col-12">
              <label className="form-label">Spesialisasi</label>
              <input className="form-control" value={form.spesialisasi} onChange={(e) => setForm({ ...form, spesialisasi: e.target.value })} placeholder="cth: Dermatologi & Venereologi" />
            </div>
          ) : !isKasir && (
            <div className="col-12">
              <label className="form-label">Alamat</label>
              <input className="form-control" value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} />
            </div>
          )}
          <div className="col-12">
            <label className="form-label">Password {editId && <small className="text-muted fw-normal">(kosongkan jika tidak diubah)</small>}</label>
            <input type="password" minLength={6} className="form-control" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={editId ? '••••••' : 'Kosongkan = default 123456'} />
          </div>
          {isDokter && !editId && (
            <div className="col-12"><div className="alert alert-light border small mb-0"><i className="bi bi-info-circle me-1" />Dokter baru otomatis mendapat jadwal praktik Senin–Sabtu 09.00–17.00. Ubah di menu <strong>Jadwal &amp; Agenda</strong>. Dokter dapat login dengan email dan password ini.</div></div>
          )}
        </form>
      </Modal>
    </div>
  );
}
