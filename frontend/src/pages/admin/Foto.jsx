import { useRef, useState } from 'react';
import api, { errMsg } from '../../api';
import { useConfirm, useToast } from '../../components/Feedback';
import { fotoUrl, refreshFoto, useFoto } from '../../components/Foto';
import { siapkanFoto } from '../../components/FotoField';
import { useFetch } from '../../hooks';

const MAX_GALERI = 6;

function Slot({ jenis, idRef = 0, urutan = 0, label, sub, file, lebar }) {
  const toast = useToast();
  const confirm = useConfirm();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const pilih = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      const data = await siapkanFoto(f);
      await api.put('/admin/foto', { jenis, id_ref: idRef, urutan, data });
      await refreshFoto();
      toast.success('Foto disimpan');
    } catch (err) { toast.error(err.response ? errMsg(err) : err.message); }
    setBusy(false);
  };

  const hapus = async () => {
    if (!(await confirm({ title: 'Hapus Foto', message: `Hapus foto "${label}"?`, confirmText: 'Hapus' }))) return;
    setBusy(true);
    try {
      await api.delete('/admin/foto', { params: { jenis, id_ref: idRef, urutan } });
      await refreshFoto();
    } catch (err) { toast.error(errMsg(err)); }
    setBusy(false);
  };

  return (
    <div className="slot-foto">
      <div className={`thumb ${lebar ? 'wide' : ''}`}>{file ? <img src={fotoUrl(file)} alt={label} /> : <i className="bi bi-image" />}</div>
      <div className="meta">
        <div className="nama">{label}</div>
        {sub && <div className="small text-muted mb-1">{sub}</div>}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pilih} />
        <div className="d-flex gap-2 flex-wrap">
          <button type="button" className="btn btn-sm btn-clinic" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Menyimpan…' : file ? 'Ganti foto' : 'Pilih foto'}</button>
          {file && <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={hapus}>Hapus</button>}
        </div>
      </div>
    </div>
  );
}

const TABS = [
  { id: 'klinik', label: 'Klinik & Galeri', icon: 'bi-building' },
  { id: 'dokter', label: 'Dokter', icon: 'bi-person-badge' },
];

function Daftar({ url, jenis, idKey, namaKey, subKey, fotoMap, kosong }) {
  const { data, loading, error } = useFetch(url);
  if (loading) return <div className="text-muted">Memuat…</div>;
  if (error) return <div className="text-danger">{error}</div>;
  if (!data || !data.length) return <div className="text-muted">{kosong}</div>;
  return (
    <div className="row g-3">
      {data.map((x) => (
        <div className="col-md-6 col-xl-4" key={x[idKey]}>
          <Slot jenis={jenis} idRef={x[idKey]} label={x[namaKey]} sub={subKey ? x[subKey] : ''} file={fotoMap[x[idKey]]} />
        </div>
      ))}
    </div>
  );
}

export default function Foto() {
  const foto = useFoto();
  const [tab, setTab] = useState('klinik');

  return (
    <>
      <div className="card-clinic card-body-pad mb-3">
        <div className="d-flex gap-2 flex-wrap mb-3">
          {TABS.map((t) => (
            <button key={t.id} type="button" className={`btn ${tab === t.id ? 'btn-clinic' : 'btn-ghost'}`} onClick={() => setTab(t.id)}>
              <i className={`bi ${t.icon} me-2`} />{t.label}
            </button>
          ))}
        </div>
        <div className="small text-muted">Foto dikecilkan otomatis sebelum diunggah. Pakai foto asli klinik, produk, dan tim Anda, atau foto berlisensi bebas pakai. Foto treatment dan skincare diatur langsung di menu Treatment dan Produk Skincare (klik ikon pensil pada item). Foto landscape terlihat paling bagus untuk klinik, dan foto wajah (potret) untuk dokter.</div>
      </div>

      {tab === 'klinik' && (
        <>
          <div className="card-clinic card-body-pad mb-3">
            <h6 className="mb-1">Foto utama beranda</h6>
            <p className="small text-muted">Tampil besar di bagian paling atas website. Disarankan foto landscape (misalnya ruang perawatan atau resepsionis klinik).</p>
            <div className="row"><div className="col-md-6"><Slot jenis="hero" label="Foto utama beranda" file={foto.hero} lebar /></div></div>
          </div>
          <div className="card-clinic card-body-pad">
            <h6 className="mb-1">Galeri klinik</h6>
            <p className="small text-muted">Foto ruangan, alat, dan suasana klinik. Isi 3 atau 6 foto agar susunannya rapi (maksimal {MAX_GALERI}).</p>
            <div className="row g-3">
              {Array.from({ length: MAX_GALERI }, (_, i) => (
                <div className="col-md-6 col-xl-4" key={i}><Slot jenis="galeri" urutan={i} label={`Galeri ${i + 1}`} file={foto.galeri[i]} lebar /></div>
              ))}
            </div>
            <div className="small text-muted mt-2">Foto galeri ditampilkan berurutan. Kalau Galeri 1 kosong tapi Galeri 2 terisi, Galeri 2 akan tampil lebih dulu.</div>
          </div>
        </>
      )}

      {tab === 'dokter' && <div className="card-clinic card-body-pad"><Daftar url="/public/doctors" jenis="dokter" idKey="id_user" namaKey="nama_lengkap" subKey="spesialisasi" fotoMap={foto.dokter} kosong="Belum ada dokter." /></div>}
    </>
  );
}
