import { useEffect, useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';

export default function Landing() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user'));

  const [treatments, setTreatments] = useState([]);
  const [products, setProducts] = useState([]);
  const [dokterList, setDokterList] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);

  // Modal Detail Item (Treatment / Produk)
  const [detailModal, setDetailModal] = useState(null);

  // Mode Checkout: 'treatment' atau 'product'
  const [orderType, setOrderType] = useState('treatment');
  const [selectedTreatment, setSelectedTreatment] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [qtyProduct, setQtyProduct] = useState(1);
  const [selectedDokter, setSelectedDokter] = useState('');
  const [tanggal, setTanggal] = useState(new Date().toISOString().split('T')[0]);
  const [jam, setJam] = useState('');

  // Modal Pembayaran (QRIS / Transfer VA)
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [metodeBayar, setMetodeBayar] = useState('QRIS');
  const [bankVA, setBankVA] = useState('BCA Virtual Account - 8801234567890');

  const jamPraktik = ['09:00', '10:30', '13:00', '14:30', '16:00', '18:30'];

  // Load masing-masing data secara terpisah agar aman
  useEffect(() => {
    axios
      .get('http://localhost:5000/api/treatments')
      .then((res) => setTreatments(res.data))
      .catch((err) => console.error('Gagal memuat treatments:', err));

    axios
      .get('http://localhost:5000/api/products')
      .then((res) => setProducts(res.data))
      .catch((err) => console.error('Gagal memuat products:', err));

    axios
      .get('http://localhost:5000/api/users/dokter')
      .then((res) => {
        setDokterList(res.data);
        if (res.data.length > 0) {
          setSelectedDokter(res.data[0].id_user);
        }
      })
      .catch((err) => console.error('Gagal memuat dokter:', err));
  }, []);

  // Cek slot jam dokter tiap kali dokter atau tanggal kalender berubah
  useEffect(() => {
    if (selectedDokter && tanggal) {
      axios
        .get('http://localhost:5000/api/booked-slots', {
          params: { id_dokter: selectedDokter, tanggal }
        })
        .then((res) => {
          setBookedSlots(res.data);
          if (res.data.includes(jam)) setJam('');
        })
        .catch((err) => console.error('Gagal memuat slot jadwal:', err));
    }
  }, [selectedDokter, tanggal]);

  const trObj = treatments.find((t) => t.id_treatment == selectedTreatment);
  const prObj = products.find((p) => p.id_product == selectedProduct);
  const totalHarga =
    orderType === 'treatment'
      ? trObj
        ? Number(trObj.harga)
        : 0
      : prObj
      ? Number(prObj.harga) * Number(qtyProduct || 1)
      : 0;

  const openPayment = (e) => {
    e.preventDefault();
    if (!user) {
      alert('Silakan login atau daftar akun pasien terlebih dahulu untuk melanjutkan pembayaran.');
      navigate('/login');
      return;
    }
    if (orderType === 'treatment' && (!selectedTreatment || !jam)) {
      alert('Pilih paket treatment dan jam praktik dokter yang masih tersedia!');
      return;
    }
    if (orderType === 'product' && !selectedProduct) {
      alert('Pilih produk skincare yang ingin dibeli!');
      return;
    }
    setShowPaymentModal(true);
  };

  const confirmPayment = async () => {
    try {
      const finalMetode = metodeBayar === 'QRIS' ? 'QRIS' : bankVA;
      await axios.post('http://localhost:5000/api/transactions', {
        kode_invoice: 'INV-' + Date.now().toString().slice(-6),
        id_pasien: user.id_user,
        id_dokter: orderType === 'treatment' ? selectedDokter : null,
        id_treatment: orderType === 'treatment' ? selectedTreatment : null,
        id_product: orderType === 'product' ? selectedProduct : null,
        qty_product: orderType === 'product' ? qtyProduct : 0,
        tanggal_transaksi: tanggal,
        jam_booking: orderType === 'treatment' ? jam : '-',
        total_bayar: totalHarga,
        metode_pembayaran: finalMetode,
        status: orderType === 'treatment' ? 'Reservasi' : 'Selesai'
      });

      setShowPaymentModal(false);
      alert('Pembayaran berhasil dikonfirmasi! Pesanan Anda telah masuk ke sistem klinik.');
    } catch (err) {
      setShowPaymentModal(false);
      alert(err.response?.data?.message || 'Gagal menyimpan booking!');
    } finally {
      if (selectedDokter && tanggal) {
        axios
          .get('http://localhost:5000/api/booked-slots', {
            params: { id_dokter: selectedDokter, tanggal }
          })
          .then((res) => setBookedSlots(res.data));
      }
      axios
        .get('http://localhost:5000/api/products')
        .then((res) => setProducts(res.data));
      setJam('');
    }
  };

  return (
    <div>
      {/* Navbar */}
      <nav className="navbar navbar-expand-lg bg-white shadow-sm sticky-top px-4 py-3">
        <div className="container">
          <a className="navbar-brand fw-bold fs-4 text-clinic" href="#home">
            Aesthetic Beauty Clinic
          </a>
          <div className="d-flex align-items-center gap-3">
            <a href="#treatments" className="nav-link fw-semibold">
              Layanan Treatment
            </a>
            <a href="#skincare" className="nav-link fw-semibold">
              Produk Skincare
            </a>
            <a href="#checkout" className="nav-link fw-semibold">
              Booking & Beli
            </a>
            {user ? (
              <Link to="/dashboard" className="btn btn-clinic px-4 fw-semibold">
                Dashboard ({user.nama_lengkap})
              </Link>
            ) : (
              <Link to="/login" className="btn btn-clinic px-4 fw-semibold">
                Login / Daftar
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section
        id="home"
        className="py-5 text-center"
        style={{ background: 'linear-gradient(135deg, #fce8ef 0%, #fff 100%)' }}
      >
        <div className="container py-3">
          <span className="badge bg-clinic mb-2 px-3 py-2">
            Klinik Kecantikan & Dermatologi Modern
          </span>
          <h1 className="display-5 fw-bold mb-3">
            Wujudkan Kulit Sehat & Glowing Alami
          </h1>
          <p className="text-muted mx-auto mb-4" style={{ maxWidth: '620px' }}>
            Pilih perawatan wajah bersama dokter spesialis kami atau pesan rangkaian
            skincare unggulan klinik dengan pembayaran instan QRIS & Virtual Account.
          </p>
          <a href="#treatments" className="btn btn-clinic btn-lg px-5 fw-semibold shadow-sm">
            Jelajahi Layanan & Produk
          </a>
        </div>
      </section>

      {/* Katalog 1: Layanan Treatment */}
      <section id="treatments" className="container py-5">
        <h3 className="fw-bold text-center mb-1">Menu Layanan Treatment</h3>
        <p className="text-muted text-center mb-4">
          Klik detail untuk melihat prosedur perawatan dan manfaatnya bagi kulit Anda
        </p>
        <div className="row g-4">
          {treatments.map((t) => (
            <div className="col-md-4" key={t.id_treatment}>
              <div className="card h-100 border-0 shadow-sm overflow-hidden">
                <img
                  src={t.foto || 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=600'}
                  alt={t.nama_treatment}
                  style={{ height: '200px', objectFit: 'cover' }}
                />
                <div className="card-body d-flex flex-column p-4">
                  <div className="d-flex justify-content-between mb-2">
                    <span className="badge bg-info text-dark">{t.kategori}</span>
                    <small className="text-muted">{t.durasi_menit} Menit</small>
                  </div>
                  <h5 className="fw-bold">{t.nama_treatment}</h5>
                  <p className="text-muted small mb-2">
                    {t.deskripsi || 'Perawatan wajah intensif untuk kesehatan dan kecerahan kulit.'}
                  </p>
                  <div className="small bg-light p-2 rounded mb-3">
                    <strong className="text-clinic">Manfaat:</strong>{' '}
                    {t.manfaat || 'Mengangkat sel kulit mati & menutrisi wajah.'}
                  </div>
                  <h5 className="fw-bold text-clinic mt-auto mb-3">
                    Rp {Number(t.harga).toLocaleString('id-ID')}
                  </h5>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-secondary w-50"
                      onClick={() => setDetailModal({ type: 'Treatment', ...t })}
                    >
                      Lihat Detail
                    </button>
                    <a
                      href="#checkout"
                      onClick={() => {
                        setOrderType('treatment');
                        setSelectedTreatment(t.id_treatment);
                      }}
                      className="btn btn-clinic w-50 fw-semibold"
                    >
                      Pilih Treatment
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Katalog 2: Produk Skincare */}
      <section id="skincare" className="py-5 bg-white">
        <div className="container">
          <h3 className="fw-bold text-center mb-1">Katalog Produk Skincare</h3>
          <p className="text-muted text-center mb-4">
            Rangkaian produk perawatan harian racikan dokter klinik
          </p>
          <div className="row g-4">
            {products.map((p) => (
              <div className="col-md-4" key={p.id_product}>
                <div className="card h-100 border shadow-sm overflow-hidden">
                  <img
                    src={p.foto || 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=600'}
                    alt={p.nama_produk}
                    style={{ height: '200px', objectFit: 'cover' }}
                  />
                  <div className="card-body d-flex flex-column p-4">
                    <span
                      className={`badge mb-2 align-self-start ${
                        p.stok > 0 ? 'bg-success' : 'bg-danger'
                      }`}
                    >
                      {p.stok > 0 ? `Stok Tersedia: ${p.stok} pcs` : 'Stok Habis'}
                    </span>
                    <h5 className="fw-bold">{p.nama_produk}</h5>
                    <p className="text-muted small mb-2">
                      {p.deskripsi || 'Skincare formulasi khusus untuk perawatan kulit harian.'}
                    </p>
                    <div className="small bg-light p-2 rounded mb-3">
                      <strong className="text-clinic">Manfaat:</strong>{' '}
                      {p.manfaat || 'Melembapkan dan melindungi skin barrier.'}
                    </div>
                    <h5 className="fw-bold text-clinic mt-auto mb-3">
                      Rp {Number(p.harga).toLocaleString('id-ID')}
                    </h5>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-outline-secondary w-50"
                        onClick={() => setDetailModal({ type: 'Produk Skincare', ...p })}
                      >
                        Detail Produk
                      </button>
                      <a
                        href="#checkout"
                        onClick={() => {
                          setOrderType('product');
                          setSelectedProduct(p.id_product);
                        }}
                        className={`btn btn-clinic w-50 fw-semibold ${p.stok <= 0 ? 'disabled' : ''}`}
                      >
                        Beli Produk
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Form Booking Treatment / Beli Produk */}
      <section id="checkout" className="container py-5">
        <div className="card border-0 shadow p-4 p-md-5 mx-auto" style={{ maxWidth: '820px' }}>
          <div className="d-flex justify-content-center gap-2 mb-4">
            <button
              type="button"
              className={`btn px-4 fw-semibold ${
                orderType === 'treatment' ? 'btn-clinic' : 'btn-outline-secondary'
              }`}
              onClick={() => setOrderType('treatment')}
            >
              1. Booking Jadwal Treatment
            </button>
            <button
              type="button"
              className={`btn px-4 fw-semibold ${
                orderType === 'product' ? 'btn-clinic' : 'btn-outline-secondary'
              }`}
              onClick={() => setOrderType('product')}
            >
              2. Beli Produk Skincare
            </button>
          </div>

          <form onSubmit={openPayment} className="row g-3">
            {orderType === 'treatment' ? (
              <>
                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Pilih Layanan Treatment</label>
                  <select
                    className="form-select"
                    value={selectedTreatment}
                    onChange={(e) => setSelectedTreatment(e.target.value)}
                    required
                  >
                    <option value="">-- Pilih Paket Treatment --</option>
                    {treatments.map((t) => (
                      <option key={t.id_treatment} value={t.id_treatment}>
                        {t.nama_treatment} - Rp {Number(t.harga).toLocaleString('id-ID')}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Pilih Dokter / Terapis</label>
                  <select
                    className="form-select"
                    value={selectedDokter}
                    onChange={(e) => setSelectedDokter(e.target.value)}
                    required
                  >
                    {dokterList.map((d) => (
                      <option key={d.id_user} value={d.id_user}>
                        {d.nama_lengkap}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold small">
                    Pilih Tanggal Kunjungan (Kalender)
                  </label>
                  <input
                    type="date"
                    className="form-control"
                    min={new Date().toISOString().split('T')[0]}
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    required
                  />
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold small d-block">
                    Pilih Jam Praktik Dokter{' '}
                    <span className="text-muted fw-normal">
                      (Slot abu-abu berarti sudah penuh dibooking)
                    </span>
                  </label>
                  <div className="d-flex flex-wrap gap-2">
                    {jamPraktik.map((slot) => {
                      const isFull = bookedSlots.includes(slot);
                      const isSelected = jam === slot;
                      return (
                        <button
                          type="button"
                          key={slot}
                          disabled={isFull}
                          onClick={() => setJam(slot)}
                          style={
                            isFull
                              ? {
                                  backgroundColor: '#adb5bd',
                                  borderColor: '#adb5bd',
                                  color: '#495057',
                                  cursor: 'not-allowed',
                                  textDecoration: 'line-through'
                                }
                              : {}
                          }
                          className={`btn px-3 py-2 fw-semibold ${
                            isFull ? '' : isSelected ? 'btn-clinic' : 'btn-outline-dark'
                          }`}
                        >
                          {slot} {isFull ? '(Penuh)' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="col-md-8">
                  <label className="form-label fw-semibold small">Pilih Produk Skincare</label>
                  <select
                    className="form-select"
                    value={selectedProduct}
                    onChange={(e) => setSelectedProduct(e.target.value)}
                    required
                  >
                    <option value="">-- Pilih Produk Skincare --</option>
                    {products.map((p) => (
                      <option key={p.id_product} value={p.id_product} disabled={p.stok <= 0}>
                        {p.nama_produk} - Rp {Number(p.harga).toLocaleString('id-ID')} (Sisa stok:{' '}
                        {p.stok})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold small">Jumlah Beli (Qty)</label>
                  <input
                    type="number"
                    min="1"
                    max={prObj?.stok || 10}
                    className="form-control"
                    value={qtyProduct}
                    onChange={(e) => setQtyProduct(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            <div className="col-12 mt-4 pt-3 border-top d-flex justify-content-between align-items-center">
              <div>
                <span className="text-muted small d-block">Total Pembayaran:</span>
                <h4 className="fw-bold text-clinic mb-0">
                  Rp {totalHarga.toLocaleString('id-ID')}
                </h4>
              </div>
              <button type="submit" className="btn btn-clinic btn-lg px-4 fw-bold">
                Lanjut ke Pembayaran →
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Modal Detail Layanan / Produk */}
      {detailModal && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <img src={detailModal.foto} alt="Detail" style={{ height: '220px', objectFit: 'cover' }} />
              <div className="modal-body p-4">
                <span className="badge bg-clinic mb-2">{detailModal.type}</span>
                <h4 className="fw-bold">{detailModal.nama_treatment || detailModal.nama_produk}</h4>
                <h5 className="text-clinic fw-bold mb-3">
                  Rp {Number(detailModal.harga).toLocaleString('id-ID')}
                </h5>
                <p className="mb-2">
                  <strong>Deskripsi Lengkap:</strong>
                  <br />
                  {detailModal.deskripsi}
                </p>
                <p className="mb-0">
                  <strong>Manfaat Utama:</strong>
                  <br />
                  {detailModal.manfaat}
                </p>
              </div>
              <div className="modal-footer border-0">
                <button className="btn btn-secondary" onClick={() => setDetailModal(null)}>
                  Tutup
                </button>
                <a
                  href="#checkout"
                  className="btn btn-clinic"
                  onClick={() => {
                    if (detailModal.type === 'Treatment') {
                      setOrderType('treatment');
                      setSelectedTreatment(detailModal.id_treatment);
                    } else {
                      setOrderType('product');
                      setSelectedProduct(detailModal.id_product);
                    }
                    setDetailModal(null);
                  }}
                >
                  Pesan Sekarang
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pembayaran QRIS / Transfer Virtual Account */}
      {showPaymentModal && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow p-3">
              <div className="modal-header border-0">
                <h5 className="modal-title fw-bold text-clinic">Pilih Metode Pembayaran</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowPaymentModal(false)}
                ></button>
              </div>
              <div className="modal-body">
                <div className="bg-light p-3 rounded mb-3 d-flex justify-content-between align-items-center">
                  <span>Total Tagihan:</span>
                  <strong className="fs-5 text-clinic">
                    Rp {totalHarga.toLocaleString('id-ID')}
                  </strong>
                </div>

                <div className="btn-group w-100 mb-3">
                  <button
                    type="button"
                    className={`btn ${metodeBayar === 'QRIS' ? 'btn-clinic' : 'btn-outline-secondary'}`}
                    onClick={() => setMetodeBayar('QRIS')}
                  >
                    Scan QRIS Instan
                  </button>
                  <button
                    type="button"
                    className={`btn ${metodeBayar === 'VA' ? 'btn-clinic' : 'btn-outline-secondary'}`}
                    onClick={() => setMetodeBayar('VA')}
                  >
                    Transfer Virtual Account
                  </button>
                </div>

                {metodeBayar === 'QRIS' ? (
                  <div className="text-center border rounded p-3">
                    <p className="small fw-semibold mb-2">
                      Scan Kode QRIS Aesthetic Beauty Clinic di bawah ini:
                    </p>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=BEAUTYCLINIC-INV-${totalHarga}`}
                      alt="QRIS Pembayaran"
                      className="border p-2 rounded mb-2"
                    />
                    <small className="text-muted d-block">
                      Mendukung GoPay, OVO, DANA, ShopeePay & Mobile Banking
                    </small>
                  </div>
                ) : (
                  <div className="border rounded p-3">
                    <label className="form-label small fw-semibold">
                      Pilih Bank Virtual Account:
                    </label>
                    <select
                      className="form-select mb-3"
                      value={bankVA}
                      onChange={(e) => setBankVA(e.target.value)}
                    >
                      <option value="BCA Virtual Account - 8801234567890">
                        BCA Virtual Account
                      </option>
                      <option value="BRI Virtual Account - 7701234567890">
                        BRI Virtual Account
                      </option>
                      <option value="Mandiri Virtual Account - 9901234567890">
                        Mandiri Virtual Account
                      </option>
                      <option value="BNI Virtual Account - 6601234567890">
                        BNI Virtual Account
                      </option>
                    </select>
                    <div className="bg-light p-3 rounded text-center">
                      <small className="text-muted d-block">Nomor Virtual Account Tujuan:</small>
                      <strong className="fs-5 text-dark">{bankVA}</strong>
                    </div>
                  </div>
                )}
              </div>
              <div className="modal-footer border-0">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowPaymentModal(false)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn-success fw-bold px-4"
                  onClick={confirmPayment}
                >
                  Saya Sudah Bayar & Konfirmasi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}SS