# Aesthetic Beauty Clinic

Aplikasi web manajemen klinik kecantikan dan toko skincare dalam satu sistem: **Website Pasien**, **Panel Dokter**, **Panel Kasir / Resepsionis**, dan **Panel Admin**.

Dibangun dengan **React 19 (Vite) + Bootstrap 5** · **Node.js + Express 5 (`mysql2`)** · **MySQL (Laragon)**

---

## Empat Peran dalam Satu Aplikasi

| Peran | Alamat | Fungsi Utama |
|---|---|---|
| **Pasien / Pengunjung** | `/` | Beranda (promo & FAQ), katalog & detail treatment/skincare, profil dokter (`/dokter-kami/:id`), tentang kami, FAQ (`/faq`), lacak pesanan (`/lacak`), **booking online** (`/booking`), **pesan skincare** (`/pesan`), serta halaman **akun** (`/akun`) dengan tab *Booking Treatment* & *Pesanan Skincare* terpisah. |
| **Dokter** | `/dokter` | Dashboard pasien hari ini, janji temu, data pasien & profil kulit, pengaturan jadwal praktik & libur, serta kelola profil dokter. |
| **Kasir / Resepsionis** | `/kasir` | Kunjungan & check-in, jadwal kontrol / follow-up pasien, pembayaran kasir (Tunai, Debit, QRIS, Transfer), dan rekap kas harian. |
| **Admin** | `/admin` | Dashboard, treatment, produk & riwayat stok (dengan notifikasi lonceng stok menipis), pengguna & profil kulit, kunjungan & kontrol, kasir & rekap, transaksi + invoice + input resi pengiriman, jadwal & agenda, kode promo/voucher, analitik & target omzet bulanan, laporan & log aktivitas (ekspor Excel/CSV), serta konten website (foto klinik & FAQ). |

Login satu pintu di `/masuk` (otomatis diarahkan sesuai peran), pendaftaran pasien di `/daftar`, serta lupa/reset password di `/lupa-password` dan `/reset-password`.

---

## Fitur Utama

- **Booking Online Anti-Bentrok (`backend/scheduling.js`)**
  Slot dicek di server di dalam transaksi database agar tidak ada jadwal ganda. Aturan: harus di dalam jam praktik dokter, dokter tidak libur, tidak beririsan dengan jadwal aktif lain, tidak di masa lalu, maksimal **60 hari** ke depan, minimal **60 menit** sebelum jadwal hari ini, dan pembatalan pasien maksimal **2 jam** sebelum jadwal.
- **Pemesanan Skincare & Pelacakan Pengiriman**
  Mendukung **Ambil di Klinik** atau **Kirim ke Alamat** (tarif ongkir tetap per wilayah di `backend/config.js`). Admin/kasir dapat mengisi **Kurir** & **No. Resi**, dan pasien dapat mengonfirmasi **Pesanan Diterima** langsung dari `/akun` atau `/lacak`.
- **Pembayaran Terpisah dari Status Pesanan**
  - **Bayar Online (Midtrans Snap)**: QRIS, Virtual Account, e-wallet, kartu. Bila tidak dibayar dalam batas waktu (`PAY_TIMEOUT_MIN`, bawaan **60 menit**), transaksi dibatalkan otomatis dan jadwal/stok dikembalikan (`backend/jobs.js`).
  - **Bayar di Kasir Klinik**: Tunai (dengan hitung kembalian), Debit, QRIS, atau Transfer.
  - Tanpa kunci Midtrans di `backend/.env`, pembayaran online otomatis nonaktif dan sistem menampilkan opsi bayar di kasir / transfer manual (`CLINIC.rekening`).
  - Alur status per jenis transaksi:
    - Booking treatment: `Reservasi → Selesai | Batal`
    - Pesanan skincare ambil di klinik: `Diproses → Selesai | Batal`
    - Pesanan skincare kirim ke alamat: `Diproses → Dikirim → Selesai | Batal`
- **Kode Promo / Voucher & Poin Member**
  Mendukung diskon persen (dengan `maks_potongan`) dan nominal. Poin member bawaan: setiap belanja Rp10.000 (lunas) = 1 poin, 1 poin = potongan Rp500 (dapat diubah di `backend/config.js`).
- **Chatbot Asisten Kulit (`backend/chat.js`)**
  Tombol **Tanya Kulit** melayang di halaman pasien. Berbasis **aturan (rule-based)** tanpa wajib API key berbayar, mengambil data **langsung dari database** (`treatments`, `skincare_products`, `dokter`, `vouchers`, `faq`). Mendukung tanya rekomendasi keluhan kulit, harga/stok, termurah/termahal, promo aktif, informasi klinik/FAQ, penyaringan keamanan medis, serta tombol chat **WhatsApp Admin**.
- **Lupa & Reset Password via Email (`backend/mailer.js`)**
  Menggunakan `nodemailer` (SMTP). Bila SMTP belum diatur di `backend/.env`, isi email otomatis dicetak di terminal selama pengembangan.
- **Upload Foto Klinik (`backend/routes/media.js`)**
  Admin dapat mengunggah foto hero, galeri, dokter, treatment, dan produk skincare (disimpan di `backend/uploads/`).
- **Operasional & Monitoring Admin**
  Notifikasi stok menipis di topbar, riwayat stok masuk/keluar, rekap kas harian, jadwal kontrol/follow-up, target omzet bulanan, serta log aktivitas admin dengan ekspor Excel/CSV.
- **Akses Halaman Booking & Pesan**
  Halaman `/booking` dan `/pesan` memerlukan akun **pasien** (pengunjung yang belum login akan diarahkan ke `/daftar` atau `/masuk` lalu dikembalikan ke halaman semula).

---

## Cara Menjalankan

1. **Start MySQL** di Laragon.
2. **Siapkan Database (`beauty_clinic`)**
   - Mulai dari nol / komputer baru: impor `database/01_fresh_install.sql` lewat phpMyAdmin (sudah termasuk data contoh).
   - Database sudah ada: cukup jalankan backend (langkah 3). `backend/migrate.js` otomatis menambahkan kolom/tabel baru (termasuk `log_aktivitas`, `profil_kulit_pasien`, `target_bulanan`, `riwayat_stok`, `faq`, `kurir`, `no_resi`, serta seed FAQ awal bila kosong).
   - *(File `02_upgrade_existing.sql`, `03_upgrade_guest_checkout.sql`, dan `04_upgrade_payment_status.sql` tersedia sebagai referensi upgrade manual untuk database versi lama.)*
3. **Jalankan Backend**
   ```powershell
   cd backend
   npm install
   node server.js        # http://localhost:5000
   ```
   *(Mode pengembangan auto-reload: `npm run dev`)*
4. **Jalankan Frontend** (di terminal terpisah)
   ```powershell
   cd frontend
   npm install
   npm run dev           # http://localhost:5173
   ```

---

## Konfigurasi Environment (`backend/.env`)

Buat file `backend/.env` (file ini otomatis diabaikan oleh `.gitignore` — **jangan pernah di-upload ke GitHub**). Variabel yang dapat diatur:

| Variabel | Keterangan |
|---|---|
| `PORT` | Port server backend (bawaan: `5000`) |
| `DB_HOST`, `DB_USER`, `DB_PASS`, `DB_NAME` | Koneksi MySQL (bawaan: `localhost`, `root`, kosong, `beauty_clinic`) |
| `APP_SECRET` | Kunci rahasia token login |
| `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY` | Kunci Midtrans Snap (kosongkan bila tidak memakai pembayaran online) |
| `MIDTRANS_PRODUCTION` | `false` untuk Sandbox, `true` untuk Production |
| `PAY_TIMEOUT_MIN` | Batas waktu pembayaran online dalam menit (bawaan: `60`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Pengaturan SMTP email untuk lupa password (opsional saat development) |

> **Catatan keamanan:** pastikan `backend/.env.example` dan `backend/.env.contoh` hanya berisi nilai contoh/placeholder sebelum repository dipublikasikan ke GitHub.

---

## Akun Contoh (dari `01_fresh_install.sql`)

| Peran | Email | Password |
|---|---|---|
| Admin | `admin@clinic.com` | `admin123` |
| Dokter | `amelia@clinic.com` | `123456` |
| Pasien | `siti@mail.com` | `123456` |

*(Akun **Kasir** dapat dibuat oleh Admin melalui menu **Pengguna & Kulit → Pengguna**.)*

---

## Struktur Proyek

```text
beauty_clinic/
├── backend/
│   ├── server.js  config.js  db.js  helpers.js  queries.js  migrate.js
│   ├── scheduling.js  guest.js  promo.js  midtrans.js  jobs.js
│   ├── chat.js  mailer.js  notif.js  log.js
│   ├── routes/
│   │   ├── auth.js  public.js  patient.js  doctor.js  kasir.js  admin.js
│   │   └── media.js  dokterProfil.js  lupaPassword.js  tambahan.js
│   └── uploads/              # foto hero, galeri, dokter, treatment, produk
├── database/
│   ├── 01_fresh_install.sql
│   ├── 02_upgrade_existing.sql
│   ├── 03_upgrade_guest_checkout.sql
│   └── 04_upgrade_payment_status.sql
└── frontend/
    └── src/
        ├── App.jsx  api.js  auth.js  config.js  utils.js  hooks.js  index.css
        ├── components/
        │   ├── Layout.jsx  PublicLayout.jsx  Guards.jsx  ChatWidget.jsx
        │   ├── FaqAccordion.jsx  StokMenipisBell.jsx  NotifBell.jsx
        │   ├── AvailabilityPicker.jsx  ScheduleEditor.jsx  AppointmentModal.jsx
        │   ├── EditTransactionModal.jsx  Invoice.jsx  OrderSuccess.jsx
        │   └── PaymentPicker.jsx  PaymentInfo.jsx  PotonganBox.jsx  Cards.jsx  Foto.jsx  Modal.jsx  Pagination.jsx  Feedback.jsx
        └── pages/
            ├── Login.jsx  Register.jsx  LupaPassword.jsx  ResetPassword.jsx
            ├── public/   Home  TreatmentList  TreatmentDetail  ProductList  ProductDetail  About  DokterProfil  Faq  Booking  Checkout  Track  Account
            ├── doctor/   DoctorDashboard  DoctorAppointments  DoctorPatients  DoctorSchedule  DoctorProfil
            ├── kasir/    Kunjungan  JadwalKontrol  RekapKas
            ├── shared/   ProfilKulit
            └── admin/    Dashboard  Treatments  Products  RiwayatStok  Foto  FaqAdmin  Users  AdminSchedule  Promo  Analitik  TargetOmzet  Kasir  Transactions  Report  LogAktivitas
```

---

## Kustomisasi Identitas & Aturan Klinik

- **Identitas klinik** (nama, alamat, telepon, WhatsApp, jam buka, rekening manual, pimpinan): ubah di `frontend/src/config.js`.
- **Aturan bisnis** (ongkos kirim per wilayah, nilai poin member, batas stok menipis, batas jam booking/batal): ubah di `backend/config.js`.
