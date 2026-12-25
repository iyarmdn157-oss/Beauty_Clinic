import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import Modal from './Modal';
import { useConfirm, useToast } from './Feedback';
import { formatDate, rupiah, statusClass, toISODate } from '../utils';

/** Detail janji temu untuk dokter: lihat data pasien, tulis catatan, tandai Selesai / Batal */
export default function AppointmentModal({ appt, onClose, onSaved }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [rekam, setRekam] = useState({ keluhan: '', tindakan: '', anjuran: '', kontrol_berikutnya: '' });
  useEffect(() => { setCatatan(appt?.catatan_dokter || ''); }, [appt]);
  useEffect(() => {
    if (!appt || !appt.id_treatment) return;
    api.get(`/doctor/appointments/${appt.id_transaction}/rekam`)
      .then((r) => setRekam({ keluhan: r.data.keluhan || '', tindakan: r.data.tindakan || '', anjuran: r.data.anjuran || '', kontrol_berikutnya: r.data.kontrol_berikutnya ? String(r.data.kontrol_berikutnya).slice(0, 10) : '' }))
      .catch(() => {});
  }, [appt]);
  const simpanRekam = async () => {
    setSaving(true);
    try {
      const r = await api.put(`/doctor/appointments/${appt.id_transaction}/rekam`, rekam);
      toast.success(r.data.message);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };
  if (!appt) return null;

  const update = async (status, msg) => {
    setSaving(true);
    try {
      await api.put(`/doctor/appointments/${appt.id_transaction}`, { status, catatan_dokter: catatan });
      toast.success(msg);
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };
  const cancel = async () => {
    if (await confirm({ title: 'Batalkan Janji', message: `Batalkan janji ${appt.nama_pasien} pada ${formatDate(appt.tanggal_transaksi)} ${appt.jam_mulai || ''}? Jam tersebut akan kembali tersedia untuk pasien lain.`, confirmText: 'Ya, Batalkan' })) {
      update('Batal', 'Janji temu dibatalkan.');
    }
  };

  const open = appt.status === 'Reservasi';
  const belumWaktunya = String(appt.tanggal_transaksi).slice(0, 10) > toISODate();
  return (
    <Modal open size="lg" title="Detail Janji Temu" onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost me-auto" onClick={onClose}>Tutup</button>
          {open && <button className="btn btn-icon del px-3 w-auto" onClick={cancel} disabled={saving}>Batalkan Janji</button>}
          <button className="btn btn-soft" onClick={() => update(appt.status, 'Catatan berhasil disimpan.')} disabled={saving}>Simpan Catatan</button>
          {open && <button className="btn btn-clinic" onClick={() => update('Selesai', 'Janji ditandai selesai.')} disabled={saving || belumWaktunya} title={belumWaktunya ? 'Baru bisa diselesaikan pada tanggal jadwalnya' : ''}><i className="bi bi-check2-circle me-1" />Tandai Selesai</button>}
        </>
      }>
      <div className="row g-3">
        <div className="col-md-6">
          <div className="text-muted small">Pasien</div>
          <div className="fw-semibold fs-6">{appt.nama_pasien}</div>
          <div className="small"><i className="bi bi-telephone me-1" />{appt.hp_pasien || '-'}</div>
        </div>
        <div className="col-md-6 text-md-end">
          <span className={`chip ${statusClass(appt.status)}`}>{appt.status}</span>
          <div className="fw-semibold mt-1">{formatDate(appt.tanggal_transaksi, true)}</div>
          <div className="text-muted small">{appt.jam_mulai ? `${appt.jam_mulai} – ${appt.jam_selesai}` : 'Tanpa jam'}</div>
        </div>
        <div className="col-12"><hr className="my-1" /></div>
        <div className="col-md-6">
          <div className="text-muted small">Treatment</div>
          <div className="fw-semibold">{appt.nama_treatment}</div>
          <small className="text-muted">{appt.kategori_treatment} · {appt.durasi_menit} menit</small>
        </div>
        <div className="col-md-6">
          <div className="text-muted small">Produk Skincare</div>
          <div className="fw-semibold">{appt.nama_produk ? `${appt.nama_produk} (${appt.qty_product}x)` : '-'}</div>
          <small className="text-muted">Total {rupiah(appt.total_bayar)}</small>
        </div>
        <div className="col-12">
          <div className="text-muted small">Catatan dari pasien</div>
          <div className="p-2 rounded" style={{ background: 'var(--blush-soft)' }}>{appt.catatan || <span className="text-muted">Tidak ada catatan.</span>}</div>
        </div>
        {appt.id_treatment && appt.status !== 'Batal' && (
          <div className="col-12">
            <div className="p-3 rounded border">
              <div className="fw-semibold mb-2"><i className="bi bi-clipboard2-pulse me-1 text-rose" />Rekam Perawatan <small className="text-muted fw-normal">(bisa dilihat pasien setelah janji Selesai)</small></div>
              <div className="row g-2">
                <div className="col-md-6"><label className="form-label">Keluhan</label><textarea className="form-control" rows="2" value={rekam.keluhan} onChange={(e) => setRekam({ ...rekam, keluhan: e.target.value })} /></div>
                <div className="col-md-6"><label className="form-label">Tindakan</label><textarea className="form-control" rows="2" value={rekam.tindakan} onChange={(e) => setRekam({ ...rekam, tindakan: e.target.value })} /></div>
                <div className="col-md-8"><label className="form-label">Anjuran</label><textarea className="form-control" rows="2" value={rekam.anjuran} onChange={(e) => setRekam({ ...rekam, anjuran: e.target.value })} /></div>
                <div className="col-md-4"><label className="form-label">Kontrol berikutnya</label><input type="date" className="form-control" value={rekam.kontrol_berikutnya} onChange={(e) => setRekam({ ...rekam, kontrol_berikutnya: e.target.value })} /></div>
                <div className="col-12"><button type="button" className="btn btn-soft btn-sm" onClick={simpanRekam} disabled={saving}>Simpan Rekam Perawatan</button></div>
              </div>
            </div>
          </div>
        )}
        <div className="col-12">
          <label className="form-label">Catatan dokter / hasil perawatan</label>
          <textarea className="form-control" rows="4" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Tulis kondisi kulit, tindakan, anjuran, atau jadwal kontrol berikutnya..." />
        </div>
      </div>
    </Modal>
  );
}
