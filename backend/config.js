// Konfigurasi terpusat backend
// Baca file backend/.env (bila ada) tanpa library tambahan. Format: NAMA=nilai per baris.
try {
  require('fs').readFileSync(require('path').join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
} catch { /* tidak ada .env: pakai nilai bawaan */ }
module.exports = {
  port: process.env.PORT || 5000,
  db: {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '', // default Laragon: kosong
    // >>> Jika nama database Anda berbeda, ubah di sini <<<
    database: process.env.DB_NAME || 'beauty_clinic',
  },
  secret: process.env.APP_SECRET || 'beauty-clinic-uas-secret-key',
  tokenTtlMs: 8 * 60 * 60 * 1000, // token login berlaku 8 jam

  // ---- Pembayaran online (Midtrans Snap). Isi lewat environment variable / file .env, JANGAN ditulis di kode. ----
  //   MIDTRANS_SERVER_KEY, MIDTRANS_CLIENT_KEY, MIDTRANS_PRODUCTION=true (kosong = sandbox/uji coba)
  payment: {
    serverKey: process.env.MIDTRANS_SERVER_KEY || '',
    clientKey: process.env.MIDTRANS_CLIENT_KEY || '',
    production: process.env.MIDTRANS_PRODUCTION === 'true',
    snapUrl: process.env.MIDTRANS_SNAP_URL || '', // override (untuk pengujian)
    apiUrl: process.env.MIDTRANS_API_URL || '',
  },

  // ---- Chatbot konsultasi kulit (Claude API). Isi ANTHROPIC_API_KEY di backend/.env; kosong = chatbot nonaktif. ----
  chat: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
    model: process.env.CHAT_MODEL || 'claude-haiku-5-5',
    apiUrl: process.env.ANTHROPIC_API_URL || 'https://api.anthropic.com',
    clinicName: process.env.CLINIC_NAME || 'Aesthetic Beauty Clinic',
    perWindow: 30,           // maks. pesan chat per alamat IP per 10 menit
  },

  onlinePayTimeoutMin: Number(process.env.PAY_TIMEOUT_MIN) || 60, // booking/pesanan online yang belum dibayar dibatalkan otomatis setelah ini

  // ---- Ongkos kirim: tarif tetap per wilayah. SILAKAN UBAH sesuai tarif klinik ----
  // Poin member: tiap belanja Rp10.000 (lunas) = 1 poin; 1 poin = potongan Rp500. Silakan sesuaikan.
  POIN: { belanjaPerPoin: 10000, nilai: 500 },
  SHIPPING: [
    { nama: 'Kota Cilegon', tarif: 10000 },
    { nama: 'Serang', tarif: 15000 },
    { nama: 'Banten lainnya', tarif: 20000 },
    { nama: 'Jabodetabek', tarif: 25000 },
    { nama: 'Pulau Jawa lainnya', tarif: 35000 },
    { nama: 'Luar Pulau Jawa', tarif: 60000 },
  ],

  lowStock: 5, // batas "stok menipis"
  // Status dipisah per JENIS transaksi (booking treatment vs pesanan produk):
  //   treatment      : Reservasi -> Selesai | Batal
  //   pesanan ambil  : Diproses  -> Selesai | Batal
  //   pesanan kirim  : Diproses  -> Dikirim -> Selesai | Batal
  STATUS_TREATMENT: ['Reservasi', 'Selesai', 'Batal'],
  STATUS_ORDER_PICKUP: ['Diproses', 'Selesai', 'Batal'],
  STATUS_ORDER_SHIP: ['Diproses', 'Dikirim', 'Selesai', 'Batal'],
  STATUS_LIST: ['Reservasi', 'Diproses', 'Dikirim', 'Selesai', 'Batal'],
  STATUS_ACTIVE: ['Reservasi', 'Diproses', 'Dikirim'], // belum selesai & belum batal
  // Pembayaran dipisah dari status pesanan
  // Online = bayar lewat website (Midtrans); Kasir = pelanggan memilih bayar di klinik (metode final dicatat kasir:
  // Tunai/Debit/QRIS). Transfer = transfer manual (dicatat admin/kasir).
  PAYMENT_LIST: ['Tunai', 'Transfer', 'QRIS', 'Debit', 'Online', 'Kasir'],
  KASIR_METHODS: ['Tunai', 'Debit', 'QRIS', 'Transfer'], // metode yang boleh dicatat di halaman Kasir
  PAYMENT_STATUS_LIST: ['Belum Bayar', 'Lunas'],
  MANAGED_ROLES: ['pasien', 'dokter', 'kasir'], // role yang dikelola admin di halaman Users

  // ---- Aturan booking ----
  slotStepMin: 30,     // pilihan jam setiap 30 menit
  bookingMaxDays: 60,  // pasien maksimal booking 60 hari ke depan
  minLeadMin: 60,      // booking hari ini minimal 60 menit dari sekarang
  cancelLeadMin: 120,  // pasien hanya bisa batal sampai 2 jam sebelum jadwal
  maxActivePerPatient: 5,   // batas booking/pesanan aktif per pasien/tamu (cegah spam)
  publicWritesPerHour: 30,  // batas pembuatan booking/pesanan publik per alamat IP per jam
};
