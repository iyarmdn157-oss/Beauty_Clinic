import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { getUser, saveSession } from '../../auth';
import { useConfirm, useToast } from '../../components/Feedback';
import { fotoUrl, refreshFoto, useFoto } from '../../components/Foto';
import { siapkanFoto } from '../../components/FotoField';

const KOSONG = { nama_lengkap: '', email: '', no_hp: '', spesialisasi: '', pengalaman_tahun: '', bio: '', pendidikan: '', pengalaman: '', keahlian: '' };

export default function DoctorProfil() {
  const toast = useToast();
  const confirm = useConfirm();
  const foto = useFoto();
  const input = useRef(null);
  const [idUser, setIdUser] = useState(null);
  const [form, setForm] = useState(KOSONG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyFoto, setBusyFoto] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/doctor/profil');
      setIdUser(data.id_user);
      setForm({ ...KOSONG, ...data });
    } catch (err) { toast.error(errMsg(err)); } finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const file = idUser ? foto.dokter?.[idUser] : null;

  const simpan = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/doctor/profil', form);
      saveSession({ ...getUser(), nama_lengkap: data.nama_lengkap }, localStorage.getItem('token'));
      toast.success('Profil berhasil disimpan. Pasien akan melihat perubahannya.');
    } catch (err) { toast.error(errMsg(err)); } finally { setSaving(false); }
  };

  const pilihFoto = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusyFoto(true);
    try {
      const data = await siapkanFoto(f, 1000);
      await api.put('/doctor/profil/foto', { data });
      await refreshFoto();
      toast.success('Foto profil disimpan');
    } catch (err) { toast.error(err.response ? errMsg(err) : err.message); }
    setBusyFoto(false);
  };

  const hapusFoto = async () => {
    if (!(await confirm({ title: 'Hapus Foto', message: 'Hapus foto profil Anda?', confirmText: 'Hapus' }))) return;
    setBusyFoto(true);
    try { await api.delete('/doctor/profil/foto'); await refreshFoto(); } catch (err) { toast.error(errMsg(err)); }
    setBusyFoto(false);
  };

  if (loading) return <div className="text-center py-5"><span className="spinner-border spinner-border-sm" /> Memuat profil...</div>;

  return (
    <div>
      <div className="page-header">
        <div><h3 className="font-serif">Profil Saya</h3><p>Data diri dan pengalaman Anda tampil di halaman profil dokter untuk pasien.</p></div>
        {idUser && <Link to={`/dokter-kami/${idUser}`} target="_blank" className="btn btn-soft"><i className="bi bi-eye me-2" />Lihat tampilan pasien</Link>}
      </div>

      <div className="card-clinic card-body-pad mb-3">
        <h6 className="mb-3">Foto Profil</h6>
        <div className="slot-foto" style={{ maxWidth: 520 }}>
          <div className="thumb">{file ? <img src={fotoUrl(file)} alt="Foto profil" /> : <i className="bi bi-person" />}</div>
          <div className="meta">
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pilihFoto} />
            <div className="d-flex gap-2 flex-wrap mb-1">
              <button type="button" className="btn btn-sm btn-clinic" disabled={busyFoto} onClick={() => input.current.click()}>{busyFoto ? 'Memproses…' : file ? 'Ganti foto' : 'Pilih foto'}</button>
              {file && <button type="button" className="btn btn-sm btn-ghost" disabled={busyFoto} onClick={hapusFoto}>Hapus</button>}
            </div>
            <div className="small text-muted">Foto wajah dari dada ke atas dengan latar polos. Foto langsung tersimpan setelah dipilih.</div>
          </div>
        </div>
      </div>

      <form onSubmit={simpan}>
        <div className="card-clinic card-body-pad mb-3">
          <h6 className="mb-3">Data Diri</h6>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Nama Lengkap (beserta gelar)</label><input className="form-control" value={form.nama_lengkap} onChange={set('nama_lengkap')} maxLength={100} required /></div>
            <div className="col-md-6"><label className="form-label">Spesialisasi</label><input className="form-control" value={form.spesialisasi} onChange={set('spesialisasi')} maxLength={100} placeholder="cth: Dermatologi & Estetika" /></div>
            <div className="col-md-6"><label className="form-label">No. HP</label><input className="form-control" value={form.no_hp} onChange={set('no_hp')} maxLength={20} /></div>
            <div className="col-md-6"><label className="form-label">Email <small className="text-muted fw-normal">(untuk login, hubungi admin untuk mengubah)</small></label><input className="form-control" value={form.email} disabled /></div>
          </div>
        </div>

        <div className="card-clinic card-body-pad mb-3">
          <h6 className="mb-1">Profil Profesional</h6>
          <p className="small text-muted">Bagian ini dibaca pasien sebelum memilih dokter. Untuk daftar, tulis satu poin per baris (maksimal 10 baris).</p>
          <div className="row g-3">
            <div className="col-md-4"><label className="form-label">Lama Pengalaman (tahun)</label><input type="number" min="0" max="60" className="form-control" value={form.pengalaman_tahun} onChange={set('pengalaman_tahun')} /></div>
            <div className="col-12"><label className="form-label">Tentang Saya</label><textarea className="form-control" rows="4" maxLength={1500} value={form.bio} onChange={set('bio')} placeholder="Ceritakan singkat latar belakang dan pendekatan Anda dalam merawat pasien..." /></div>
            <div className="col-md-6"><label className="form-label">Pendidikan</label><textarea className="form-control" rows="4" value={form.pendidikan} onChange={set('pendidikan')} placeholder={'Dokter Umum, Universitas Indonesia\nSp.KK, Universitas Gadjah Mada'} /></div>
            <div className="col-md-6"><label className="form-label">Pengalaman Kerja</label><textarea className="form-control" rows="4" value={form.pengalaman} onChange={set('pengalaman')} placeholder={'Dokter estetika, Klinik A (2018–2021)\nKonsultan kulit, RS B (2021–sekarang)'} /></div>
            <div className="col-12"><label className="form-label">Keahlian</label><textarea className="form-control" rows="3" value={form.keahlian} onChange={set('keahlian')} placeholder={'Perawatan jerawat\nLaser pigmentasi\nAnti-aging'} /></div>
          </div>
        </div>

        <button className="btn btn-clinic" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan Profil'}</button>
      </form>
    </div>
  );
}
