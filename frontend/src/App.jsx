import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { FeedbackProvider } from './components/Feedback';
import Layout from './components/Layout';
import PublicLayout from './components/PublicLayout';
import { RequirePatient } from './components/Guards';

import Login from './pages/Login';
import Register from './pages/Register';
import LupaPassword from './pages/LupaPassword';
import ResetPassword from './pages/ResetPassword';

// Website pasien (publik)
import Home from './pages/public/Home';
import TreatmentList from './pages/public/TreatmentList';
import TreatmentDetail from './pages/public/TreatmentDetail';
import ProductList from './pages/public/ProductList';
import ProductDetail from './pages/public/ProductDetail';
import About from './pages/public/About';
import DokterProfilPublik from './pages/public/DokterProfil';
import Faq from './pages/public/Faq';
import Booking from './pages/public/Booking';
import Checkout from './pages/public/Checkout';
import Track from './pages/public/Track';
import Account from './pages/public/Account';

// Panel admin
import Dashboard from './pages/admin/Dashboard';
import Treatments from './pages/admin/Treatments';
import Products from './pages/admin/Products';
import RiwayatStok from './pages/admin/RiwayatStok';
import Foto from './pages/admin/Foto';
import FaqAdmin from './pages/admin/FaqAdmin';
import Users from './pages/admin/Users';
import Transactions from './pages/admin/Transactions';
import Kasir from './pages/admin/Kasir';
import Kunjungan from './pages/kasir/Kunjungan';
import JadwalKontrol from './pages/kasir/JadwalKontrol';
import RekapKas from './pages/kasir/RekapKas';
import ProfilKulit from './pages/shared/ProfilKulit';
import Report from './pages/admin/Report';
import AdminSchedule from './pages/admin/AdminSchedule';
import Promo from './pages/admin/Promo';
import Analitik from './pages/admin/Analitik';
import TargetOmzet from './pages/admin/TargetOmzet';
import LogAktivitas from './pages/admin/LogAktivitas';

// Panel dokter
import DoctorDashboard from './pages/doctor/DoctorDashboard';
import DoctorAppointments from './pages/doctor/DoctorAppointments';
import DoctorPatients from './pages/doctor/DoctorPatients';
import DoctorSchedule from './pages/doctor/DoctorSchedule';
import DoctorProfil from './pages/doctor/DoctorProfil';

export default function App() {
  return (
    <FeedbackProvider>
      <BrowserRouter>
        <Routes>
          {/* ===== Website pasien ===== */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/treatment" element={<TreatmentList />} />
            <Route path="/treatment/:id" element={<TreatmentDetail />} />
            <Route path="/skincare" element={<ProductList />} />
            <Route path="/skincare/:id" element={<ProductDetail />} />
            <Route path="/tentang" element={<About />} />
            <Route path="/dokter-kami/:id" element={<DokterProfilPublik />} />
            <Route path="/faq" element={<Faq />} />
            <Route path="/booking" element={<RequirePatient daftar><Booking /></RequirePatient>} />
            <Route path="/pesan" element={<RequirePatient daftar><Checkout /></RequirePatient>} />
            <Route path="/lacak" element={<Track />} />
            <Route path="/akun" element={<RequirePatient><Account /></RequirePatient>} />
          </Route>

          {/* ===== Login & daftar ===== */}
          <Route path="/masuk" element={<Login />} />
          <Route path="/daftar" element={<Register />} />
          <Route path="/lupa-password" element={<LupaPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* ===== Panel admin ===== */}
          <Route path="/admin" element={<Layout role="admin" />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="treatments" element={<Treatments />} />
            <Route path="products" element={<Products />} />
            <Route path="riwayat-stok" element={<RiwayatStok />} />
            <Route path="foto" element={<Foto />} />
            <Route path="faq" element={<FaqAdmin />} />
            <Route path="jadwal" element={<AdminSchedule />} />
            <Route path="promo" element={<Promo />} />
            <Route path="analitik" element={<Analitik />} />
            <Route path="target" element={<TargetOmzet />} />
            <Route path="users" element={<Users />} />
            <Route path="profil-kulit" element={<ProfilKulit />} />
            <Route path="kunjungan" element={<Kunjungan />} />
            <Route path="kontrol" element={<JadwalKontrol />} />
            <Route path="kasir" element={<Kasir />} />
            <Route path="rekap-kas" element={<RekapKas />} />
            <Route path="transactions" element={<Transactions />} />
            <Route path="report" element={<Report />} />
            <Route path="log" element={<LogAktivitas />} />
          </Route>

          {/* ===== Panel kasir / resepsionis ===== */}
          <Route path="/kasir" element={<Layout role="kasir" />}>
            <Route index element={<Navigate to="kunjungan" replace />} />
            <Route path="kunjungan" element={<Kunjungan />} />
            <Route path="kontrol" element={<JadwalKontrol />} />
            <Route path="pembayaran" element={<Kasir />} />
            <Route path="rekap" element={<RekapKas />} />
          </Route>

          {/* ===== Panel dokter ===== */}
          <Route path="/dokter" element={<Layout role="dokter" />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DoctorDashboard />} />
            <Route path="janji" element={<DoctorAppointments />} />
            <Route path="pasien" element={<DoctorPatients />} />
            <Route path="profil-kulit" element={<ProfilKulit />} />
            <Route path="jadwal" element={<DoctorSchedule />} />
            <Route path="profil" element={<DoctorProfil />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </FeedbackProvider>
  );
}
