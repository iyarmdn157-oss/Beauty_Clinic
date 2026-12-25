import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import InvoiceModal from '../../components/Invoice';
import Modal from '../../components/Modal';
import Bintang from '../../components/Bintang';
import AvailabilityPicker from '../../components/AvailabilityPicker';
import { ProductCard } from '../../components/Cards';
import { LoadingBlock } from '../../components/Cards';
import { useConfirm, useToast } from '../../components/Feedback';
import { getUser, saveSession } from '../../auth';
import { canCancel, formatDate, isActive, isOrder, payClass, rupiah, statusClass, statusLabel, toISODate } from '../../utils';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];

function JadwalModal({ trx, onClose, onDone }) {
  const toast = useToast();
  const [tanggal, setTanggal] = useState('');
  const [pilih, setPilih] = useState({ dokterId: null, jam: '' });
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const maks = new Date();
  maks.setDate(maks.getDate() + 60);

  const simpan = async () => {
    setSaving(true);
    try {
      const res = await api.put(`/patient/bookings/${trx.id_transaction}/jadwal`, { tanggal, id_dokter: pilih.dokterId, jam_mulai: pilih.jam });
      toast.success(res.data.message);
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
      setPilih((p) => ({ ...p, jam: '' }));
      setRefreshKey((k) => k + 1);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open size="lg" title={`Ubah Jadwal ${trx.kode_invoice}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Tutup</button><button className="btn btn-clinic" disabled={!tanggal || !pilih.jam || saving} onClick={simpan}>{saving ? 'Menyimpan...' : 'Simpan Jadwal Baru'}</button></>}>
      <p className="small text-muted">Jadwal sekarang: <strong>{formatDate(trx.tanggal_transaksi, true)}, {trx.jam_mulai}</strong> ({trx.nama_dokter})</p>
      <label className="form-label">Tanggal baru</label>
      <input type="date" className="form-control mb-3" style={{ maxWidth: 240 }} min={toISODate()} max={toISODate(maks)} value={tanggal}
        onChange={(e) => { setTanggal(e.target.value); setPilih((p) => ({ ...p, jam: '' })); }} />
      <AvailabilityPicker endpoint={`/patient/bookings/${trx.id_transaction}/availability`} treatmentId={trx.id_treatment} date={tanggal}
        value={pilih} refreshKey={refreshKey} onChange={({ dokterId, jam }) => setPilih({ dokterId, jam })} />
    </Modal>
  );
}

function UlasanModal({ trx, onClose, onDone }) {
  const toast = useToast();
  const [bintang, setBintang] = useState(0);
  const [komentar, setKomentar] = useState('');
  const kirim = async () => {
    try {
      const res = await api.post('/patient/ulasan', { id_transaction: trx.id_transaction, bintang, komentar });
      toast.success(res.data.message);
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  return (
    <Modal open title={`Ulasan ${trx.nama_treatment}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Tutup</button><button className="btn btn-clinic" disabled={!bintang} onClick={kirim}>Kirim Ulasan</button></>}>
      <div className="text-center mb-3"><Bintang nilai={bintang} onPilih={setBintang} /></div>
      <textarea className="form-control" rows="3" maxLength={300} value={komentar} onChange={(e) => setKomentar(e.target.value)} placeholder="Ceritakan pengalaman Anda (opsional)" />
    </Modal>
  );
}

function BookingCard({ t, onCancel, onDiterima, onInvoice, onJadwal, onUlas }) {
  const [, m, d] = String(t.tanggal_transaksi).slice(0, 10).split('-');
  const bisaKonfirmasi = isOrder(t) && t.status === 'Dikirim' && t.status_bayar === 'Lunas';
  return (
    <div className="booking-card">
      <div className="booking-date"><strong>{Number(d)}</strong><small>{MONTHS[Number(m) - 1]}</small></div>
      <div className="flex-grow-1">
        <div className="d-flex justify-content-between flex-wrap gap-2">
          <div>
            <div className="fw-semibold">{t.nama_treatment}</div>
            <div className="small text-muted">{t.kode_invoice}</div>
          </div>
          <span className="d-flex gap-2 align-self-start"><span className={`chip ${statusClass(t.status)}`}>{statusLabel(t)}</span><span className={`chip ${payClass(t.status_bayar)}`}>{t.status_bayar}</span></span>
        </div>
        <div className="small mt-2 d-flex flex-wrap gap-3">
          {isOrder(t)
            ? <span><i className="bi bi-truck me-1 text-rose" />{t.metode_ambil || 'Ambil di klinik'}</span>
            : <>
                <span><i className="bi bi-clock me-1 text-rose" />{t.jam_mulai ? `${t.jam_mulai} – ${t.jam_selesai}` : 'Tanpa jam'}</span>
                <span><i className="bi bi-person-badge me-1 text-rose" />{t.nama_dokter}</span>
              </>}
          {t.nama_produk && <span><i className="bi bi-droplet me-1 text-rose" />{t.nama_produk} ({t.qty_product}x)</span>}
          <span><i className="bi bi-wallet2 me-1 text-rose" />{t.metode_bayar}</span>
          <span className="fw-semibold">{rupiah(t.total_bayar)}</span>
        </div>
        {(t.kurir || t.no_resi) && (
          <div className="small mt-2 p-2 rounded d-flex flex-wrap align-items-center gap-2" style={{ background: 'var(--blush-soft)' }}>
            <i className="bi bi-truck text-rose" />
            <span><strong>Pengiriman:</strong> {t.kurir || '-'}</span>
            {t.no_resi && <span>· Resi: <strong className="user-select-all">{t.no_resi}</strong></span>}
          </div>
        )}
        {t.rekam && (
          <div className="small mt-2 p-2 rounded" style={{ background: 'var(--blush-soft)' }}>
            <strong><i className="bi bi-clipboard2-pulse me-1" />Rekam perawatan</strong>
            {t.rekam.keluhan && <div><span className="text-muted">Keluhan:</span> {t.rekam.keluhan}</div>}
            {t.rekam.tindakan && <div><span className="text-muted">Tindakan:</span> {t.rekam.tindakan}</div>}
            {t.rekam.anjuran && <div><span className="text-muted">Anjuran:</span> {t.rekam.anjuran}</div>}
            {t.rekam.kontrol_berikutnya && <div><span className="text-muted">Kontrol berikutnya:</span> {formatDate(t.rekam.kontrol_berikutnya, true)}</div>}
          </div>
        )}
        {t.catatan_dokter && t.status === 'Selesai' && (
          <div className="small mt-2 p-2 rounded" style={{ background: 'var(--blush-soft)' }}><strong>Catatan dokter:</strong> {t.catatan_dokter}</div>
        )}
        <div className="d-flex gap-2 mt-3 flex-wrap">
          {t.status !== 'Batal' && <button className="btn btn-sm btn-ghost" onClick={() => onInvoice(t)}><i className="bi bi-receipt me-1" />Bukti / Struk</button>}
          {bisaKonfirmasi && <button className="btn btn-sm btn-clinic" onClick={() => onDiterima(t)}><i className="bi bi-box-seam-fill me-1" />Pesanan Diterima</button>}
          {t.status === 'Reservasi' && canCancel({ ...t, status_bayar: 'Belum Bayar' }) && <button className="btn btn-sm btn-soft" onClick={() => onJadwal(t)}><i className="bi bi-calendar-week me-1" />Ubah Jadwal</button>}
          {!isOrder(t) && t.status === 'Selesai' && (t.bintang
            ? <span className="align-self-center"><Bintang nilai={t.bintang} /></span>
            : <button className="btn btn-sm btn-clinic" onClick={() => onUlas(t)}><i className="bi bi-star me-1" />Beri Ulasan</button>)}
          {canCancel(t) && <button className="btn btn-sm btn-icon del px-3 w-auto" onClick={() => onCancel(t)}>Batalkan</button>}
          {isActive(t) && !canCancel(t) && !bisaKonfirmasi && (
            <small className="text-muted align-self-center">
              {isOrder(t) ? 'Butuh bantuan? Hubungi klinik via WhatsApp.' : 'Perubahan jadwal: hubungi klinik.'}
            </small>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Account() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState('booking');
  const [bookings, setBookings] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [profile, setProfile] = useState(null);
  const [saving, setSaving] = useState(false);

  const [ubah, setUbah] = useState(null);
  const [ulas, setUlas] = useState(null);
  const [poin, setPoin] = useState(null);
  const [wish, setWish] = useState(null);

  const load = useCallback(async () => {
    try {
      const [b, p] = await Promise.all([api.get('/patient/bookings'), api.get('/patient/profile')]);
      setBookings(b.data);
      api.get('/patient/wishlist').then((r) => setWish(r.data)).catch(() => setWish([]));
      api.get('/patient/poin').then((r) => setPoin(r.data)).catch(() => {});
      setProfile({ ...p.data, alamat: p.data.alamat || '', password: '' });
    } catch (err) {
      toast.error(errMsg(err));
      setBookings([]);
    }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const cancel = async (t) => {
    if (!(await confirm({ title: 'Batalkan Booking', message: `Batalkan ${t.nama_treatment || t.nama_produk} tanggal ${formatDate(t.tanggal_transaksi)} ${t.jam_mulai || ''}?`, confirmText: 'Ya, Batalkan' }))) return;
    try {
      const res = await api.put(`/patient/bookings/${t.id_transaction}/cancel`);
      toast.success(res.data.message);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const terimaPesanan = async (t) => {
    if (!(await confirm({ title: 'Konfirmasi Pesanan Diterima', message: `Sudah menerima pesanan ${t.kode_invoice} (${t.nama_produk || 'skincare'}) dalam kondisi baik?`, confirmText: 'Ya, Sudah Diterima' }))) return;
    try {
      const res = await api.put(`/patient/orders/${t.id_transaction}/diterima`);
      toast.success(res.data.message);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/patient/profile', profile);
      saveSession({ ...getUser(), nama_lengkap: res.data.nama_lengkap }, localStorage.getItem('token'));
      toast.success('Profil berhasil diperbarui.');
      setProfile((p) => ({ ...p, password: '' }));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const today = toISODate();
  const listTreatment = (bookings || []).filter((t) => !isOrder(t));
  const listProduk = (bookings || []).filter(isOrder);

  const upcomingTreatment = listTreatment.filter((t) => isActive(t) && String(t.tanggal_transaksi).slice(0, 10) >= today)
    .sort((a, b) => `${a.tanggal_transaksi}${a.jam_mulai}`.localeCompare(`${b.tanggal_transaksi}${b.jam_mulai}`));
  const historyTreatment = listTreatment.filter((t) => !upcomingTreatment.includes(t));

  const activeProduk = listProduk.filter((t) => isActive(t));
  const historyProduk = listProduk.filter((t) => !activeProduk.includes(t));

  return (
    <>
      <div className="page-banner">
        <div className="pub-container">
          <div className="crumbs"><Link to="/">Beranda</Link> / Akun Saya</div>
          <h1 className="font-serif">Akun Saya</h1>
          <p className="text-muted mb-0">Halo, {getUser()?.nama_lengkap}.</p>
          {poin && <span className="chip st-rose mt-2 d-inline-block"><i className="bi bi-gem me-1" />Poin member: {poin.poin} (senilai {rupiah(poin.poin * poin.nilai)})</span>}
        </div>
      </div>
      <div className="pub-container py-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
          <div className="nav-tabs-clinic flex-wrap">
            <button className={tab === 'booking' ? 'active' : ''} onClick={() => setTab('booking')}>
              <i className="bi bi-calendar2-check me-1" />Booking Treatment
              {bookings && <span className="chip st-rose ms-1">{listTreatment.length}</span>}
            </button>
            <button className={tab === 'produk' ? 'active' : ''} onClick={() => setTab('produk')}>
              <i className="bi bi-bag-heart me-1" />Pesanan Skincare
              {bookings && <span className="chip st-gold ms-1">{listProduk.length}</span>}
            </button>
            <button className={tab === 'wishlist' ? 'active' : ''} onClick={() => setTab('wishlist')}><i className="bi bi-heart me-1" />Wishlist</button>
            <button className={tab === 'profil' ? 'active' : ''} onClick={() => setTab('profil')}><i className="bi bi-person me-1" />Profil</button>
          </div>
          {tab === 'produk'
            ? <Link to="/skincare" className="btn btn-clinic"><i className="bi bi-bag-plus me-1" />Belanja Skincare</Link>
            : <Link to="/booking" className="btn btn-clinic"><i className="bi bi-plus-lg me-1" />Booking Baru</Link>}
        </div>

        {tab === 'booking' && (!bookings ? <LoadingBlock /> : (
          <>
            <h5 className="font-serif mb-3">Jadwal Mendatang</h5>
            {upcomingTreatment.length === 0 ? (
              <div className="card-clinic empty-state mb-4"><i className="bi bi-calendar-plus" /><p className="mt-2 mb-3">Belum ada jadwal treatment mendatang.</p><Link to="/treatment" className="btn btn-soft">Lihat Treatment</Link></div>
            ) : <div className="d-grid gap-3 mb-4">{upcomingTreatment.map((t) => <BookingCard key={t.id_transaction} t={t} onCancel={cancel} onDiterima={terimaPesanan} onInvoice={setInvoice} onJadwal={setUbah} onUlas={setUlas} />)}</div>}

            <h5 className="font-serif mb-3">Riwayat Treatment</h5>
            {historyTreatment.length === 0 ? <div className="text-muted">Belum ada riwayat treatment.</div>
              : <div className="d-grid gap-3">{historyTreatment.map((t) => <BookingCard key={t.id_transaction} t={t} onCancel={cancel} onDiterima={terimaPesanan} onInvoice={setInvoice} onJadwal={setUbah} onUlas={setUlas} />)}</div>}
          </>
        ))}

        {tab === 'produk' && (!bookings ? <LoadingBlock /> : (
          <>
            <h5 className="font-serif mb-3">Pesanan Aktif</h5>
            {activeProduk.length === 0 ? (
              <div className="card-clinic empty-state mb-4"><i className="bi bi-bag-heart" /><p className="mt-2 mb-3">Belum ada pesanan skincare aktif.</p><Link to="/skincare" className="btn btn-soft">Lihat Skincare</Link></div>
            ) : <div className="d-grid gap-3 mb-4">{activeProduk.map((t) => <BookingCard key={t.id_transaction} t={t} onCancel={cancel} onDiterima={terimaPesanan} onInvoice={setInvoice} onJadwal={setUbah} onUlas={setUlas} />)}</div>}

            <h5 className="font-serif mb-3">Riwayat Pesanan</h5>
            {historyProduk.length === 0 ? <div className="text-muted">Belum ada riwayat pesanan skincare.</div>
              : <div className="d-grid gap-3">{historyProduk.map((t) => <BookingCard key={t.id_transaction} t={t} onCancel={cancel} onDiterima={terimaPesanan} onInvoice={setInvoice} onJadwal={setUbah} onUlas={setUlas} />)}</div>}
          </>
        ))}

        {tab === 'wishlist' && (!wish ? <LoadingBlock /> : wish.length === 0
          ? <div className="card-clinic empty-state"><i className="bi bi-heart" /><p className="mt-2 mb-3">Belum ada produk di wishlist.</p><Link to="/skincare" className="btn btn-soft">Lihat Skincare</Link></div>
          : <div className="row g-3">{wish.map((p) => <div className="col-sm-6 col-lg-4" key={p.id_product}><ProductCard p={p} /></div>)}</div>)}

        {tab === 'profil' && profile && (
          <form onSubmit={saveProfile} className="card-clinic card-body-pad" style={{ maxWidth: 640 }}>
            <div className="row g-3">
              <div className="col-12"><label className="form-label">Email</label><input className="form-control" value={profile.email} disabled /></div>
              <div className="col-12"><label className="form-label">Nama Lengkap</label><input className="form-control" value={profile.nama_lengkap} onChange={(e) => setProfile({ ...profile, nama_lengkap: e.target.value })} required /></div>
              <div className="col-md-6"><label className="form-label">No. HP</label><input className="form-control" value={profile.no_hp || ''} onChange={(e) => setProfile({ ...profile, no_hp: e.target.value })} required /></div>
              <div className="col-md-6"><label className="form-label">Password Baru <span className="text-muted fw-normal">(opsional)</span></label><input type="password" minLength={6} className="form-control" value={profile.password} onChange={(e) => setProfile({ ...profile, password: e.target.value })} placeholder="Kosongkan jika tidak diubah" /></div>
              <div className="col-12"><label className="form-label">Alamat</label><input className="form-control" value={profile.alamat} onChange={(e) => setProfile({ ...profile, alamat: e.target.value })} /></div>
              <div className="col-12"><button className="btn btn-clinic" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</button></div>
            </div>
          </form>
        )}
      </div>
      <InvoiceModal trx={invoice} onClose={() => setInvoice(null)} />
      {ubah && <JadwalModal trx={ubah} onClose={() => setUbah(null)} onDone={() => { setUbah(null); load(); }} />}
      {ulas && <UlasanModal trx={ulas} onClose={() => setUlas(null)} onDone={() => { setUlas(null); load(); }} />}
    </>
  );
}
