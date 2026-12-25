// Identitas klinik — dipakai di website, kop laporan, dan invoice. Ubah sesuai data klinik Anda.
export const CLINIC = {
  nama: 'AESTHETIC BEAUTY CLINIC',
  tagline: 'Beauty Clinic & Skincare',
  slogan: 'Kulit sehat, percaya diri, bercahaya.',
  deskripsi:
    'Klinik kecantikan dan perawatan wajah dengan dokter berpengalaman, teknologi modern, dan produk skincare pilihan untuk setiap kebutuhan kulit Anda.',
  alamat: 'Jl. Raya Serang No. 88, Kota Serang, Banten 42111',
  telp: '(0254) 123 456',
  whatsapp: '085536637819', // format internasional tanpa + (untuk tombol WhatsApp)
  email: 'info@aestheticclinic.id',
  instagram: '@aestheticbeautyclinic',
  kota: 'Serang',
  pimpinan: 'dr. Amelia Putri, Sp.KK',
  jabatanPimpinan: 'Pimpinan Klinik',
  // >>> GANTI dengan rekening & QRIS klinik yang asli. Tampil di halaman sukses booking/pesanan (metode Transfer/QRIS). <<<
  rekening: [
    { bank: 'BCA', noRek: '1234567890', atasNama: 'Aesthetic Beauty Clinic' },
    { bank: 'Mandiri', noRek: '9876543210', atasNama: 'Aesthetic Beauty Clinic' },
  ],
  jamOperasional: [
    { hari: 'Senin – Sabtu', jam: '09.00 – 17.00 WIB' },
    { hari: 'Minggu & Hari Libur Nasional', jam: 'Tutup' },
  ],
  fasilitas: [
    { icon: 'bi-person-badge', judul: 'Dokter Berpengalaman', teks: 'Setiap tindakan ditangani langsung oleh dokter dan terapis terlatih.' },
    { icon: 'bi-shield-check', judul: 'Higienis & Aman', teks: 'Alat steril sekali pakai dan standar kebersihan klinik yang ketat.' },
    { icon: 'bi-lightning-charge', judul: 'Teknologi Modern', teks: 'Perangkat laser dan radiofrequency generasi terbaru.' },
    { icon: 'bi-calendar-check', judul: 'Booking Online', teks: 'Pilih dokter dan jam sendiri, tanpa antre dan tanpa bentrok jadwal.' },
  ],
};

export const LOW_STOCK_LIMIT = 5;
export const BOOKING_CANCEL_LEAD_MIN = 120; // sama dengan backend (config.cancelLeadMin)
export const TREATMENT_CATEGORIES = ['Brightening', 'Acne Care', 'Anti-Aging', 'Hydration', 'Facial', 'Laser', 'Peeling'];
export const PRODUCT_CATEGORIES = ['Cleanser', 'Toner', 'Serum', 'Moisturizer', 'Sunscreen', 'Masker', 'Lainnya'];
// Metode yang bisa dicatat admin/kasir. 'Online' = lunas lewat website (Midtrans), 'Kasir' = pelanggan memilih bayar di klinik (belum ditentukan Tunai/Debit/QRIS).
export const PAYMENT_METHODS = ['Tunai', 'Debit', 'QRIS', 'Transfer', 'Online', 'Kasir'];
export const KASIR_METHODS = ['Tunai', 'Debit', 'QRIS', 'Transfer'];

// Pilihan metode bayar untuk pengunjung (ikon + penjelasan singkat)
export const PAYMENT_OPTIONS = {
  Online: { icon: 'bi-phone', judul: 'Bayar Online Sekarang', teks: 'QRIS, Virtual Account, e-wallet, atau kartu — langsung lunas' },
  Kasir: { icon: 'bi-shop', judul: 'Bayar di Kasir Klinik', teks: 'Tunai, Debit, atau QRIS saat datang' },
  Tunai: { icon: 'bi-cash-coin', judul: 'Tunai', teks: 'Bayar tunai' },
  Transfer: { icon: 'bi-bank', judul: 'Transfer Bank', teks: 'Transfer manual ke rekening klinik, lalu kirim bukti via WhatsApp' },
  QRIS: { icon: 'bi-qr-code-scan', judul: 'QRIS', teks: 'Scan QRIS' },
  Debit: { icon: 'bi-credit-card-2-front', judul: 'Kartu Debit', teks: 'Gesek kartu di kasir' },
};
export const PAYMENT_STATUS = ['Belum Bayar', 'Lunas'];

// Status per JENIS transaksi (sama dengan backend/config.js)
export const STATUS_TREATMENT = ['Reservasi', 'Selesai', 'Batal'];
export const STATUS_ORDER_PICKUP = ['Diproses', 'Selesai', 'Batal'];
export const STATUS_ORDER_SHIP = ['Diproses', 'Dikirim', 'Selesai', 'Batal'];
export const STATUS_ALL = ['Reservasi', 'Diproses', 'Dikirim', 'Selesai', 'Batal'];
export const STATUS_ACTIVE = ['Reservasi', 'Diproses', 'Dikirim'];

// Tampilan kartu per kategori (ikon + warna) karena belum ada foto produk/treatment
export const CATEGORY_STYLE = {
  Brightening: { icon: 'bi-brightness-high', tone: 'gold' },
  'Acne Care': { icon: 'bi-shield-plus', tone: 'sage' },
  'Anti-Aging': { icon: 'bi-hourglass-split', tone: 'plum' },
  Hydration: { icon: 'bi-droplet', tone: 'sky' },
  Facial: { icon: 'bi-flower1', tone: 'rose' },
  Laser: { icon: 'bi-lightning-charge', tone: 'peach' },
  Peeling: { icon: 'bi-layers', tone: 'sage' },
  Cleanser: { icon: 'bi-droplet', tone: 'sky' },
  Toner: { icon: 'bi-moisture', tone: 'sage' },
  Serum: { icon: 'bi-eyedropper', tone: 'gold' },
  Moisturizer: { icon: 'bi-heart', tone: 'rose' },
  Sunscreen: { icon: 'bi-sun', tone: 'peach' },
  Masker: { icon: 'bi-emoji-smile', tone: 'plum' },
  Lainnya: { icon: 'bi-bag-heart', tone: 'rose' },
};

// Teks cadangan jika admin belum mengisi deskripsi di database
export const TREATMENT_FALLBACK = {
  Brightening: { deskripsi: 'Perawatan untuk mencerahkan dan meratakan warna kulit agar tampak lebih segar dan bercahaya.', manfaat: ['Mencerahkan kulit kusam', 'Meratakan warna kulit', 'Kulit tampak lebih sehat'] },
  'Acne Care': { deskripsi: 'Perawatan khusus kulit berjerawat untuk membersihkan pori, mengurangi peradangan, dan mencegah jerawat baru.', manfaat: ['Mengurangi jerawat aktif', 'Membersihkan pori', 'Mengontrol minyak berlebih'] },
  'Anti-Aging': { deskripsi: 'Perawatan untuk mengencangkan kulit dan menyamarkan tanda penuaan seperti garis halus dan kerutan.', manfaat: ['Menyamarkan garis halus', 'Mengencangkan kulit', 'Merangsang kolagen'] },
  Hydration: { deskripsi: 'Perawatan hidrasi intensif untuk mengembalikan kelembapan kulit yang kering dan dehidrasi.', manfaat: ['Melembapkan secara mendalam', 'Kulit lebih kenyal', 'Tampak plump dan sehat'] },
  default: { deskripsi: 'Perawatan wajah profesional yang ditangani oleh dokter dan terapis berpengalaman di klinik kami.', manfaat: ['Ditangani tenaga profesional', 'Alat steril dan higienis', 'Disesuaikan kebutuhan kulit'] },
};
export const PRODUCT_FALLBACK = {
  deskripsi: 'Produk skincare pilihan klinik yang direkomendasikan dokter untuk menunjang hasil perawatan di rumah.',
  cara_pakai: 'Gunakan sesuai anjuran dokter atau petunjuk pada kemasan. Lakukan uji tempel sebelum pemakaian pertama.',
};