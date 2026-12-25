import { useRef, useState } from 'react';
import api, { errMsg } from '../api';
import { useConfirm, useToast } from './Feedback';
import { fotoUrl, refreshFoto, useFoto } from './Foto';

/** Kecilkan foto di browser (maks 1400px, JPEG) supaya upload cepat dan situs tetap ringan */
export function siapkanFoto(file, maksSisi = 1400) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Gunakan foto berformat JPG, PNG, atau WebP'));
    if (file.size > 20 * 1024 * 1024) return reject(new Error('Ukuran file terlalu besar (maksimal 20 MB)'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const skala = Math.min(1, maksSisi / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * skala);
      c.height = Math.round(img.height * skala);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; // PNG transparan jadi latar putih
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('File tidak bisa dibaca sebagai gambar')); };
    img.src = url;
  });
}

/** Unggah foto untuk data yang baru saja dibuat (id baru dari server) */
export async function uploadFotoBaru(jenis, id, data) {
  await api.put('/admin/foto', { jenis, id_ref: id, urutan: 0, data });
  await refreshFoto();
}

/** Bersihkan foto milik data yang sudah dihapus (gagal pun tidak masalah) */
export async function hapusFotoItem(jenis, id) {
  try {
    await api.delete('/admin/foto', { params: { jenis, id_ref: id, urutan: 0 } });
    await refreshFoto();
  } catch { /* abaikan */ }
}

/** Kotak kecil foto di baris tabel */
export function RowThumb({ jenis, id }) {
  const foto = useFoto();
  const file = foto[jenis]?.[id];
  return file
    ? <img className="row-thumb" src={fotoUrl(file)} alt="" loading="lazy" />
    : <span className="row-thumb"><i className="bi bi-image" /></span>;
}

/**
 * Bagian "Foto" di dalam form edit.
 * - Data lama (idRef ada): foto langsung diunggah begitu dipilih.
 * - Data baru (idRef kosong): foto ditampung dulu (pending) dan diunggah setelah data berhasil disimpan.
 */
export default function FotoField({ jenis, idRef, pending, onPending, label = 'Foto', petunjuk }) {
  const toast = useToast();
  const confirm = useConfirm();
  const foto = useFoto();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const tersimpan = idRef ? foto[jenis]?.[idRef] : null;
  const tampil = pending || (tersimpan ? fotoUrl(tersimpan) : '');

  const pilih = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      const data = await siapkanFoto(f);
      if (idRef) {
        await api.put('/admin/foto', { jenis, id_ref: idRef, urutan: 0, data });
        await refreshFoto();
        toast.success('Foto disimpan');
      } else {
        onPending(data);
      }
    } catch (err) { toast.error(err.response ? errMsg(err) : err.message); }
    setBusy(false);
  };

  const hapus = async () => {
    if (!idRef) return onPending(null);
    if (!(await confirm({ title: 'Hapus Foto', message: 'Hapus foto ini?', confirmText: 'Hapus' }))) return;
    setBusy(true);
    try {
      await api.delete('/admin/foto', { params: { jenis, id_ref: idRef, urutan: 0 } });
      await refreshFoto();
    } catch (err) { toast.error(errMsg(err)); }
    setBusy(false);
  };

  return (
    <div className="col-12">
      <label className="form-label">{label}</label>
      <div className="slot-foto">
        <div className="thumb wide">{tampil ? <img src={tampil} alt="Pratinjau foto" /> : <i className="bi bi-image" />}</div>
        <div className="meta">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pilih} />
          <div className="d-flex gap-2 flex-wrap mb-1">
            <button type="button" className="btn btn-sm btn-clinic" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Memproses…' : tampil ? 'Ganti foto' : 'Pilih foto'}</button>
            {tampil && <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={hapus}>Hapus</button>}
          </div>
          <div className="small text-muted">
            {!idRef && pending ? 'Foto akan diunggah saat data disimpan. ' : ''}{petunjuk}
          </div>
        </div>
      </div>
    </div>
  );
}
