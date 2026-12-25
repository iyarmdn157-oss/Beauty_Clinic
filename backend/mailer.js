// Pengirim email (SMTP) lewat paket `nodemailer`.
// Pengaturan dibaca dari backend/.env:
//   SMTP_HOST, SMTP_PORT (465 atau 587), SMTP_USER, SMTP_PASS, MAIL_FROM
// Kalau belum diatur (atau nodemailer belum terpasang), email TIDAK dikirim; isinya dicetak di terminal
// supaya fitur tetap bisa dicoba saat pengembangan. Saat NODE_ENV=production, isi email tidak dicetak.
require('./config'); // memuat backend/.env

let transporter = null;

const smtpSiap = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

async function kirimEmail({ to, subject, text, html }) {
  const produksi = process.env.NODE_ENV === 'production';
  const cetak = (alasan) => {
    if (produksi) { console.error(`[EMAIL] Tidak terkirim ke ${to}: ${alasan}`); return; }
    console.log(`\n[EMAIL - ${alasan}]\nKe     : ${to}\nSubjek : ${subject}\n${text}\n`);
  };

  if (!smtpSiap()) { cetak('SMTP belum diatur di backend/.env, email hanya dicetak di sini'); return { terkirim: false }; }

  let nodemailer;
  try { nodemailer = require('nodemailer'); } catch {
    cetak('paket nodemailer belum terpasang (jalankan: npm install nodemailer)');
    return { terkirim: false };
  }

  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  await transporter.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text, html });
  return { terkirim: true };
}

module.exports = { kirimEmail, smtpSiap };
