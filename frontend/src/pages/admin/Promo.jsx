import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useConfirm, useToast } from '../../components/Feedback';
import { formatDate, rupiah, toISODate } from '../../utils';

function statusVoucher(v) {
  if (!v.aktif) return { text: 'Nonaktif', cls: 'st-muted' };
  if (v.berlaku_sampai && String(v.berlaku_sampai).slice(0, 10) < toISODate()) {
    return { text: 'Kedaluwarsa', cls: 'st-danger' };
  }
  if (Number(v.kuota) > 0 && Number(v.terpakai) >= Number(v.kuota)) {
    return { text: 'Kuota Habis', cls: 'st-warning' };
  }
  return { text: 'Aktif', cls: 'st-success' };
}

const KOSONG = { kode: '', judul: '', tipe: 'nominal', nilai: '', min_belanja: '', maks_potongan: '', kuota: '', berlaku_sampai: '', aktif: true };

export default function Promo() {
  const toast = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState([]);
  const [form, setForm] = useState(KOSONG);
  const [editId, setEditId] = useState(null);

  const load = useCallback(() => api.get('/admin/vouchers').then((r) => setList(r.data)).catch((e) => toast.error(errMsg(e))), [toast]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const reset = () => { setForm(KOSONG); setEditId(null); };

  const simpan = async (e) => {
    e.preventDefault();
    try {
      const r = editId ? await api.put(`/admin/vouchers/${editId}`, form) : await api.post('/admin/vouchers', form);
      toast.success(r.data.message);
      reset();
      load();
    } catch (err) { toast.error(errMsg(err)); }
  };

  const edit = (v) => {
    setEditId(v.id_voucher);
    setForm({
      kode: v.kode, judul: v.judul, tipe: v.tipe, nilai: Number(v.nilai), min_belanja: Number(v.min_belanja), maks_potongan: Number(v.maks_potongan),
      kuota: v.kuota, berlaku_sampai: v.berlaku_sampai ? String(v.berlaku_sampai).slice(0, 10) : '', aktif: !!v.aktif,
    });
    window.scrollTo(0, 0);
  };

  const hapus = async (v) => {
    if (!(await confirm({ title: 'Hapus Promo', message: `Hapus promo ${v.kode}?`, confirmText: 'Hapus' }))) return;
    try { await api.delete(`/admin/vouchers/${v.id_voucher}`); load(); } catch (err) { toast.error(errMsg(err)); }
  };

  const input = (k, label, props = {}, col = 'col-md-3') => (
    <div className={col}><label className="form-label">{label}</label><input className="form-control" value={form[k]} onChange={set(k)} {...props} /></div>
  );

  return (
    <>
      <form onSubmit={simpan} className="card-clinic card-body-pad mb-3">
        <div className="row g-3">
          {input('kode', 'Kode voucher', { placeholder: 'GLOW50', required: true })}
          {input('judul', 'Judul promo', { placeholder: 'Diskon akhir tahun', required: true }, 'col-md-6')}
          <div className="col-md-3"><label className="form-label">Jenis potongan</label>
            <select className="form-select" value={form.tipe} onChange={set('tipe')}><option value="nominal">Rupiah</option><option value="persen">Persen</option></select></div>
          {input('nilai', form.tipe === 'persen' ? 'Potongan (%)' : 'Potongan (Rp)', { type: 'number', min: 1, required: true })}
          {input('min_belanja', 'Minimal belanja (Rp)', { type: 'number', min: 0 })}
          {form.tipe === 'persen' && input('maks_potongan', 'Maks. potongan (Rp, 0 = bebas)', { type: 'number', min: 0 })}
          {input('kuota', 'Kuota (0 = tanpa batas)', { type: 'number', min: 0 })}
          {input('berlaku_sampai', 'Berlaku sampai', { type: 'date' })}
          <div className="col-md-3 d-flex align-items-end"><label className="d-flex gap-2"><input type="checkbox" className="form-check-input" checked={form.aktif} onChange={(e) => setForm({ ...form, aktif: e.target.checked })} />Aktif</label></div>
          <div className="col-12 d-flex gap-2"><button className="btn btn-clinic">{editId ? 'Simpan Perubahan' : 'Tambah Promo'}</button>{editId && <button type="button" className="btn btn-ghost" onClick={reset}>Batal</button>}</div>
        </div>
      </form>

      <div className="card-clinic card-body-pad">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead><tr><th>Kode</th><th>Judul</th><th>Potongan</th><th>Berlaku sampai</th><th>Terpakai</th><th>Status</th><th /></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan="7" className="text-center text-muted">Belum ada promo.</td></tr>}
              {list.map((v) => {
                const st = statusVoucher(v);
                return (
                <tr key={v.id_voucher}>
                  <td><strong>{v.kode}</strong></td>
                  <td>{v.judul}</td>
                  <td>
                    <div>{v.tipe === 'persen' ? `${Number(v.nilai)}%` : rupiah(v.nilai)}</div>
                    {(Number(v.min_belanja) > 0 || (v.tipe === 'persen' && Number(v.maks_potongan) > 0)) && (
                      <small className="text-muted">
                        {Number(v.min_belanja) > 0 && `Min. ${rupiah(v.min_belanja)}`}
                        {Number(v.min_belanja) > 0 && v.tipe === 'persen' && Number(v.maks_potongan) > 0 && ' · '}
                        {v.tipe === 'persen' && Number(v.maks_potongan) > 0 && `Maks. ${rupiah(v.maks_potongan)}`}
                      </small>
                    )}
                  </td>
                  <td>{v.berlaku_sampai ? formatDate(v.berlaku_sampai) : '-'}</td>
                  <td>{v.terpakai}{v.kuota > 0 ? ` / ${v.kuota}` : ''}</td>
                  <td><span className={`chip ${st.cls}`}>{st.text}</span></td>
                  <td className="text-end text-nowrap"><button className="btn btn-sm btn-ghost me-1" onClick={() => edit(v)}>Ubah</button><button className="btn btn-sm btn-ghost" onClick={() => hapus(v)}>Hapus</button></td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
