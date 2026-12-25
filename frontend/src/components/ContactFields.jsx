/** Kolom "Data Diri" ala toko online — dipakai di Booking dan Pesan Skincare */
export default function ContactFields({ form, set, showEmail = true, addressLabel = 'Alamat', addressRequired = false, addressHint }) {
  return (
    <div className="row g-3">
      <div className="col-md-6">
        <label className="form-label">Nama Lengkap</label>
        <input className="form-control" value={form.nama} onChange={(e) => set({ nama: e.target.value })} placeholder="Nama sesuai identitas" required />
      </div>
      <div className="col-md-6">
        <label className="form-label">No. HP / WhatsApp</label>
        <input className="form-control" inputMode="tel" value={form.hp} onChange={(e) => set({ hp: e.target.value })} placeholder="081234567890" required />
      </div>
      {showEmail && (
        <div className="col-12">
          <label className="form-label">Email <span className="text-muted fw-normal">(opsional)</span></label>
          <input type="email" className="form-control" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="nama@email.com" />
        </div>
      )}
      <div className="col-12">
        <label className="form-label">{addressLabel} {!addressRequired && <span className="text-muted fw-normal">(opsional)</span>}</label>
        <textarea className="form-control" rows="2" value={form.alamat} onChange={(e) => set({ alamat: e.target.value })} required={addressRequired}
          placeholder="Jalan, nomor rumah, kecamatan, kota, kode pos" />
        {addressHint && <div className="form-text">{addressHint}</div>}
      </div>
    </div>
  );
}
