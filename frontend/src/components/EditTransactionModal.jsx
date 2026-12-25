import { useMemo, useState } from 'react';
import api, { errMsg } from '../api';
import AvailabilityPicker from './AvailabilityPicker';
import Modal from './Modal';
import { useToast } from './Feedback';
import { useShipping } from '../shipping';
import { PAYMENT_METHODS, PAYMENT_STATUS } from '../config';
import { formatDate, isOrder, payClass, rupiah, statusClass, statusOptions, toISODate } from '../utils';

/**
 * Admin: UPDATE PESANAN. Bentuk formnya menyesuaikan jenis transaksi:
 *  - Booking treatment : status (Reservasi/Selesai/Batal), jadwal (tanggal/dokter/jam), pembayaran, data pemesan
 *  - Pesanan produk    : status (Diproses/[Dikirim]/Selesai/Batal), pengambilan & alamat, pembayaran, data pemesan
 * Treatment/produk/qty tidak diubah di sini karena memengaruhi harga & stok (batalkan lalu buat ulang).
 */
export default function EditTransactionModal({ trx, onClose, onSaved }) {
  const toast = useToast();
  const order = isOrder(trx);
  const initial = useMemo(() => ({
    nama_kontak: trx.nama_pasien || '', hp_kontak: trx.hp_pasien || '', catatan: trx.catatan || '',
    metode_bayar: trx.metode_bayar || 'Tunai', status_bayar: trx.status_bayar || 'Belum Bayar', status: trx.status,
    metode_ambil: trx.metode_ambil || 'Ambil di klinik', alamat_kirim: trx.alamat_kirim || '', wilayah_kirim: trx.wilayah_kirim || '',
    kurir: trx.kurir || '', no_resi: trx.no_resi || '',
    tanggal: String(trx.tanggal_transaksi).slice(0, 10), id_dokter: trx.id_dokter || null, jam_mulai: trx.jam_mulai || '',
  }), [trx]);
  const [f, setF] = useState(initial);
  const [dokterNama, setDokterNama] = useState(trx.nama_dokter);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const zona = useShipping();

  const statuses = statusOptions({ ...trx, metode_ambil: f.metode_ambil });
  const set = (patch) => setF((cur) => {
    const next = { ...cur, ...patch };
    const opts = statusOptions({ ...trx, metode_ambil: next.metode_ambil });
    if (!opts.includes(next.status)) next.status = opts[0];                       // mis. Dikirim -> ambil di klinik
    if (next.status === 'Selesai') next.status_bayar = 'Lunas';                  // selesai selalu lunas
    return next;
  });
  const bind = (k) => ({ value: f[k], onChange: (e) => set({ [k]: e.target.value }) });

  const canReschedule = !order && f.status === 'Reservasi';
  const slotChanged = f.tanggal !== initial.tanggal || f.id_dokter !== initial.id_dokter || f.jam_mulai !== initial.jam_mulai;
  const needAddress = order && f.metode_ambil === 'Kirim ke alamat' && f.alamat_kirim.trim().length < 10;
  const changed = Object.keys(initial).some((k) => f[k] !== initial[k]);
  const needZone = order && f.metode_ambil === 'Kirim ke alamat' && initial.metode_ambil !== 'Kirim ke alamat' && !f.wilayah_kirim;
  const canSave = !needZone && changed && f.nama_kontak.trim() && f.hp_kontak.trim() && !needAddress && !(canReschedule && !f.jam_mulai) && !saving;

  const save = async () => {
    const patch = {};
    ['nama_kontak', 'hp_kontak', 'catatan', 'metode_bayar', 'status_bayar', 'status'].forEach((k) => { if (f[k] !== initial[k]) patch[k] = f[k]; });
    if (order) ['metode_ambil', 'alamat_kirim', 'wilayah_kirim', 'kurir', 'no_resi'].forEach((k) => { if (f[k] !== initial[k]) patch[k] = f[k]; });
    if (canReschedule && slotChanged) Object.assign(patch, { tanggal: f.tanggal, id_dokter: f.id_dokter, jam_mulai: f.jam_mulai });
    setSaving(true);
    try {
      await api.put(`/transactions/${trx.id_transaction}`, patch);
      toast.success(`Pesanan ${trx.kode_invoice} berhasil diperbarui.`);
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
      setRefreshKey((k) => k + 1);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open size="lg" title={`Update ${order ? 'Pesanan Produk' : 'Booking Treatment'} — ${trx.kode_invoice}`} onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn btn-clinic" disabled={!canSave} onClick={save}>{saving ? 'Menyimpan...' : <><i className="bi bi-check2-circle me-1" />Simpan Perubahan</>}</button>
      </>}>
      <div className="p-2 rounded mb-3 small d-flex flex-wrap gap-3 align-items-center" style={{ background: 'var(--blush-soft)' }}>
        <span><strong>{order ? 'Skincare' : trx.nama_treatment}</strong>{trx.nama_produk && ` ${order ? '' : '+ '}${trx.nama_produk} (${trx.qty_product}x)`}</span>
        <span className="fw-semibold">{rupiah(trx.total_bayar)}</span>
        <span className={`chip ${statusClass(trx.status)}`}>{trx.status}</span>
        <span className={`chip ${payClass(trx.status_bayar)}`}>{trx.status_bayar}</span>
      </div>

      <div className="row g-3">
        <div className="col-12"><div className="fw-semibold"><i className="bi bi-flag me-1 text-rose" />Status &amp; Pembayaran</div></div>
        <div className="col-md-4">
          <label className="form-label">Status {order ? 'Pesanan' : 'Booking'}</label>
          <select className="form-select" {...bind('status')}>{statuses.map((s) => <option key={s}>{s}</option>)}</select>
          {order && <div className="form-text">{f.metode_ambil === 'Kirim ke alamat' ? 'Diproses → Dikirim → Selesai' : 'Diproses → Selesai (diambil)'}</div>}
        </div>
        <div className="col-md-4">
          <label className="form-label">Metode Pembayaran</label>
          <select className="form-select" {...bind('metode_bayar')}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Status Pembayaran</label>
          <select className="form-select" {...bind('status_bayar')} disabled={f.status === 'Selesai' || f.status === 'Batal'}>{PAYMENT_STATUS.map((s) => <option key={s}>{s}</option>)}</select>
          {f.status === 'Selesai' && <div className="form-text">Selesai = otomatis Lunas.</div>}
        </div>

        {order && <>
          <div className="col-12"><div className="fw-semibold"><i className="bi bi-truck me-1 text-rose" />Pengambilan</div></div>
          <div className="col-md-4">
            <label className="form-label">Metode</label>
            <select className="form-select" {...bind('metode_ambil')}><option>Ambil di klinik</option><option>Kirim ke alamat</option></select>
          </div>
          <div className="col-md-8">
            <label className="form-label">Alamat Pengiriman</label>
            <textarea className={`form-control ${needAddress ? 'is-invalid' : ''}`} rows="2" {...bind('alamat_kirim')} disabled={f.metode_ambil !== 'Kirim ke alamat'} placeholder="Jalan, nomor, kecamatan, kota, kode pos" />
            {needAddress && <div className="invalid-feedback">Alamat pengiriman wajib diisi lengkap.</div>}
          </div>
          {f.metode_ambil === 'Kirim ke alamat' && <>
            <div className="col-12">
              <label className="form-label">Wilayah Pengiriman (menentukan ongkir)</label>
              <select className="form-select" {...bind('wilayah_kirim')}>
                <option value="">-- Pilih wilayah --</option>
                {zona.map((z) => <option key={z.nama} value={z.nama}>{z.nama} — Rp{z.tarif.toLocaleString('id-ID')}</option>)}
              </select>
            </div>
            <div className="col-md-5">
              <label className="form-label">Kurir / Ekspedisi</label>
              <input className="form-control" maxLength={50} {...bind('kurir')} placeholder="cth: JNE, J&T, SiCepat, Gosend" />
            </div>
            <div className="col-md-7">
              <label className="form-label">No. Resi <span className="text-muted fw-normal">(opsional)</span></label>
              <input className="form-control" maxLength={80} {...bind('no_resi')} placeholder="Masukkan nomor resi pengiriman" />
              <div className="form-text">Otomatis tampil di halaman Lacak Pesanan &amp; Akun pelanggan.</div>
            </div>
          </>}
        </>}

        {!order && <>
          <div className="col-12"><div className="fw-semibold"><i className="bi bi-calendar2-week me-1 text-rose" />Jadwal</div></div>
          {!canReschedule ? (
            <div className="col-12"><div className="alert alert-light border mb-0 small">
              Jadwal: <strong>{formatDate(initial.tanggal, true)}, {trx.jam_mulai} – {trx.jam_selesai}</strong> bersama {trx.nama_dokter}.
              {' '}Jadwal hanya dapat diubah saat status <strong>Reservasi</strong>.
            </div></div>
          ) : <>
            <div className="col-md-4">
              <label className="form-label">Tanggal Kunjungan</label>
              <input type="date" className="form-control" min={toISODate()} value={f.tanggal} onChange={(e) => set({ tanggal: e.target.value, jam_mulai: '' })} />
            </div>
            <div className="col-12">
              <AvailabilityPicker endpoint="/admin/availability" treatmentId={trx.id_treatment} date={f.tanggal} refreshKey={refreshKey}
                extraParams={{ exclude_id: trx.id_transaction }} value={{ dokterId: f.id_dokter, jam: f.jam_mulai }}
                onChange={({ dokterId, jam, dokter }) => { set({ id_dokter: dokterId, jam_mulai: jam }); if (dokter) setDokterNama(dokter.nama_lengkap); }} />
              {slotChanged && f.jam_mulai && <div className="small text-success mt-2"><i className="bi bi-arrow-repeat me-1" />Dipindah ke {formatDate(f.tanggal, true)}, {f.jam_mulai} bersama {dokterNama}.</div>}
            </div>
          </>}
        </>}

        <div className="col-12"><div className="fw-semibold"><i className="bi bi-person me-1 text-rose" />Data Pemesan</div></div>
        <div className="col-md-6"><label className="form-label">Nama</label><input className="form-control" {...bind('nama_kontak')} /></div>
        <div className="col-md-6"><label className="form-label">No. HP / WhatsApp</label><input className="form-control" inputMode="tel" {...bind('hp_kontak')} /></div>
        <div className="col-12"><label className="form-label">Catatan</label><input className="form-control" maxLength={255} {...bind('catatan')} /></div>
      </div>
      <div className="small text-muted mt-3"><i className="bi bi-info-circle me-1" />Treatment, produk, dan jumlah tidak bisa diubah karena memengaruhi harga &amp; stok. Bila salah, ubah status ke <strong>Batal</strong> (stok kembali) lalu buat transaksi baru.</div>
    </Modal>
  );
}
