/**
 * LOGIKA JADWAL & BOOKING (inti aturan anti-bentrok)
 *
 * Aturan sebuah jam boleh dibooking bila:
 *  1. berada di dalam jam praktik dokter pada hari itu (tabel jadwal_dokter)
 *  2. dokter tidak libur pada tanggal itu (tabel libur_dokter)
 *  3. tidak bertabrakan dengan booking lain milik dokter yang sama (status bukan Batal)
 *  4. pasien tidak punya booking lain yang bertabrakan pada jam yang sama
 *  5. (pasien online) tanggal tidak lewat & minimal beberapa menit dari sekarang
 *
 * Dua booking "bertabrakan" bila rentang waktunya beririsan:
 *      mulai_lama < selesai_baru  DAN  selesai_lama > mulai_baru
 * (booking yang berakhir 10:00 dan yang mulai 10:00 TIDAK bentrok)
 */
const crypto = require('crypto');
const pool = require('./db');
const C = require('./config');
const { TX_SELECT } = require('./queries');
const {
  HttpError, isDate, isTime, int, text, need, isPhone, normPhone, todayLocal, nowStamp, nowMinutes, toMin, fromMin, weekdayOf, addDays,
} = require('./helpers');
const { seedDefaultSchedule } = require('./migrate');
const { hitungPotongan } = require('./promo');
const { kirim } = require('./notif');

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const overlap = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && aEnd > bStart;

/** Status yang boleh dipakai sebuah transaksi, tergantung JENIS-nya (treatment / pesanan ambil / pesanan kirim) */
const statusesFor = (t) => {
  if (t.id_treatment) return C.STATUS_TREATMENT;
  return t.metode_ambil === 'Kirim ke alamat' ? C.STATUS_ORDER_SHIP : C.STATUS_ORDER_PICKUP;
};

function checkDateAllowed(date, allowPast) {
  if (allowPast) return '';
  const today = todayLocal();
  if (date < today) return 'Tanggal sudah lewat';
  if (date > addDays(today, C.bookingMaxDays)) return `Booking maksimal ${C.bookingMaxDays} hari ke depan`;
  return '';
}

async function listDoctors() {
  const [rows] = await pool.query("SELECT id_user, nama_lengkap, spesialisasi FROM users WHERE role = 'dokter' ORDER BY nama_lengkap");
  return rows;
}

// ============================================================
//  KETERSEDIAAN: daftar dokter + slot jam untuk 1 tanggal
// ============================================================
async function buildAvailability({ treatmentId, date, dokterId = null, allowPast = false, patientId = null, excludeId = 0 }) {
  if (!isDate(date)) throw new HttpError(400, 'Tanggal tidak valid');
  const [[tr]] = await pool.query('SELECT id_treatment, nama_treatment, durasi_menit FROM treatments WHERE id_treatment = ?', [treatmentId]);
  if (!tr) throw new HttpError(404, 'Treatment tidak ditemukan');
  const dur = Number(tr.durasi_menit);

  let doctors = await listDoctors();
  if (dokterId) doctors = doctors.filter((d) => d.id_user === Number(dokterId));
  const base = { date, hari: DAY_NAMES[weekdayOf(date)], treatment: { id_treatment: tr.id_treatment, nama_treatment: tr.nama_treatment, durasi_menit: dur } };
  if (!doctors.length) return { ...base, doctors: [] };

  const ids = doctors.map((d) => d.id_user);
  const [blocks] = await pool.query(
    `SELECT id_dokter, TIME_FORMAT(jam_mulai, '%H:%i') AS mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS selesai
     FROM jadwal_dokter WHERE hari = ? AND id_dokter IN (?) ORDER BY jam_mulai`, [weekdayOf(date), ids]);
  const [libur] = await pool.query('SELECT id_dokter, keterangan FROM libur_dokter WHERE tanggal = ? AND id_dokter IN (?)', [date, ids]);
  const [busy] = await pool.query(
    `SELECT id_dokter, TIME_FORMAT(jam_mulai, '%H:%i') AS mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS selesai
     FROM transactions WHERE DATE(tanggal_transaksi) = ? AND status <> 'Batal' AND jam_mulai IS NOT NULL AND id_dokter IN (?) AND id_transaction <> ?`,
    [date, ids, excludeId]);
  let myBusy = [];
  if (patientId) {
    [myBusy] = await pool.query(
      `SELECT TIME_FORMAT(jam_mulai, '%H:%i') AS mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS selesai
       FROM transactions WHERE DATE(tanggal_transaksi) = ? AND status <> 'Batal' AND jam_mulai IS NOT NULL AND id_pasien = ? AND id_transaction <> ?`,
      [date, patientId, excludeId]);
  }

  const dateErr = checkDateAllowed(date, allowPast);
  const isToday = date === todayLocal();
  const nowMin = nowMinutes();

  const result = doctors.map((d) => {
    const mine = blocks.filter((b) => b.id_dokter === d.id_user);
    const off = libur.find((l) => l.id_dokter === d.id_user);
    let closedReason = dateErr;
    if (!closedReason && off) closedReason = `Dokter libur${off.keterangan ? ` (${off.keterangan})` : ''}`;
    if (!closedReason && !mine.length) closedReason = `Tidak praktik pada hari ${DAY_NAMES[weekdayOf(date)]}`;

    const slots = [];
    if (!closedReason) {
      const docBusy = busy.filter((b) => b.id_dokter === d.id_user);
      for (const blk of mine) {
        for (let t = toMin(blk.mulai); t + dur <= toMin(blk.selesai); t += dur) { // jam mulai berurutan sesuai durasi, agar tidak tampak tumpang tindih
          const end = t + dur;
          let available = true;
          let reason = '';
          if (!allowPast && isToday && t < nowMin + C.minLeadMin) { available = false; reason = 'Sudah lewat'; }
          else if (docBusy.some((b) => overlap(t, end, toMin(b.mulai), toMin(b.selesai)))) { available = false; reason = 'Sudah dibooking'; }
          else if (myBusy.some((b) => overlap(t, end, toMin(b.mulai), toMin(b.selesai)))) { available = false; reason = 'Bentrok dengan booking Anda'; }
          slots.push({ jam: fromMin(t), selesai: fromMin(end), available, reason });
        }
      }
    }
    return {
      id_dokter: d.id_user, nama_lengkap: d.nama_lengkap, spesialisasi: d.spesialisasi,
      closed: !!closedReason, closedReason, tersedia: slots.filter((s) => s.available).length, slots,
    };
  });
  return { ...base, doctors: result };
}

// ============================================================
//  MEMBUAT BOOKING / TRANSAKSI (dipakai pasien online & admin)
// ============================================================
async function assertNoClash(conn, { idDokter, idPasien, tanggal, start, end, excludeId = 0 }) {
  const [d] = await conn.query(
    `SELECT kode_invoice FROM transactions
     WHERE id_dokter = ? AND DATE(tanggal_transaksi) = ? AND status <> 'Batal' AND jam_mulai IS NOT NULL
       AND jam_mulai < ? AND jam_selesai > ? AND id_transaction <> ? LIMIT 1`,
    [idDokter, tanggal, fromMin(end), fromMin(start), excludeId]);
  if (d.length) throw new HttpError(409, 'Maaf, jam tersebut baru saja dibooking orang lain. Silakan pilih jam lain.');
  const [p] = await conn.query(
    `SELECT kode_invoice FROM transactions
     WHERE id_pasien = ? AND DATE(tanggal_transaksi) = ? AND status <> 'Batal' AND jam_mulai IS NOT NULL
       AND jam_mulai < ? AND jam_selesai > ? AND id_transaction <> ? LIMIT 1`,
    [idPasien, tanggal, fromMin(end), fromMin(start), excludeId]);
  if (p.length) throw new HttpError(409, `Pasien sudah memiliki booking lain (${p[0].kode_invoice}) yang bentrok pada jam tersebut.`);
}

/** Validasi sebuah slot jadwal (dipakai saat membuat booking DAN saat admin mengubah jadwal) */
async function assertSlotValid(conn, { idDokter, idPasien, tanggal, start, end, allowPast, excludeId = 0 }) {
  const dateErr = checkDateAllowed(tanggal, allowPast);
  if (dateErr) throw new HttpError(400, dateErr);
  if (!allowPast && tanggal === todayLocal() && start < nowMinutes() + C.minLeadMin) {
    throw new HttpError(400, 'Jam tersebut sudah lewat atau terlalu dekat. Pilih jam yang lebih akhir.');
  }
  const [blocks] = await conn.query(
    `SELECT TIME_FORMAT(jam_mulai, '%H:%i') AS mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS selesai
     FROM jadwal_dokter WHERE id_dokter = ? AND hari = ?`, [idDokter, weekdayOf(tanggal)]);
  if (!blocks.some((x) => start >= toMin(x.mulai) && end <= toMin(x.selesai))) {
    throw new HttpError(400, 'Jam tersebut berada di luar jam praktik dokter.');
  }
  const [off] = await conn.query('SELECT keterangan FROM libur_dokter WHERE id_dokter = ? AND tanggal = ?', [idDokter, tanggal]);
  if (off.length) throw new HttpError(400, 'Dokter libur pada tanggal tersebut.');
  await assertNoClash(conn, { idDokter, idPasien, tanggal, start, end, excludeId });
}

/** Tarif ongkir untuk sebuah wilayah (selalu dihitung di server, bukan dari browser) */
function tarifKirim(wilayah) {
  const z = C.SHIPPING.find((x) => x.nama === wilayah);
  if (!z) throw new HttpError(400, 'Pilih wilayah pengiriman');
  return z.tarif;
}

async function createBooking(b, { allowPast = false } = {}) {
  const isOrder = !b.idTreatment; // pesanan produk saja (tanpa treatment, dokter, dan jam)
  const k = b.kontak || {};
  const status = b.status || (isOrder ? 'Diproses' : 'Reservasi');
  if (!statusesFor({ id_treatment: b.idTreatment, metode_ambil: k.ambil }).includes(status)) {
    throw new HttpError(400, `Status "${status}" tidak berlaku untuk ${isOrder ? 'pesanan produk' : 'booking treatment'}`);
  }
  const metode = b.metode || 'Tunai';
  if (!C.PAYMENT_LIST.includes(metode)) throw new HttpError(400, 'Metode pembayaran tidak valid');
  let statusBayar = b.statusBayar || 'Belum Bayar';
  if (!C.PAYMENT_STATUS_LIST.includes(statusBayar)) throw new HttpError(400, 'Status pembayaran tidak valid');
  if (status === 'Selesai') statusBayar = 'Lunas'; // transaksi selesai = sudah dibayar
  if (status === 'Selesai' && !isOrder && b.tanggal > todayLocal()) throw new HttpError(400, 'Treatment dengan jadwal yang belum tiba tidak bisa langsung berstatus Selesai.');
  const qty = b.idProduct ? int(b.qty || 1, 'Qty produk', { min: 1 }) : 0;
  if (isOrder && !b.idProduct) throw new HttpError(400, 'Pilih produk yang ingin dipesan');
  if (!isOrder && !isTime(b.jamMulai)) throw new HttpError(400, 'Jam booking wajib dipilih');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let tr = null;
    let start = null;
    let end = null;
    if (!isOrder) {
      // Kunci baris dokter: booking untuk dokter yang sama diproses BERGANTIAN,
      // sehingga dua orang yang menekan "Booking" bersamaan tidak bisa mendapat jam yang sama.
      const [[dokter]] = await conn.query("SELECT id_user FROM users WHERE id_user = ? AND role = 'dokter' FOR UPDATE", [b.idDokter]);
      if (!dokter) throw new HttpError(400, 'Dokter tidak ditemukan');
      [[tr]] = await conn.query('SELECT harga, durasi_menit FROM treatments WHERE id_treatment = ?', [b.idTreatment]);
      if (!tr) throw new HttpError(400, 'Treatment tidak ditemukan');
    }
    const [[pasien]] = await conn.query("SELECT id_user FROM users WHERE id_user = ? AND role = 'pasien' FOR UPDATE", [b.idPasien]);
    if (!pasien) throw new HttpError(400, 'Pasien tidak ditemukan');

    if (!isOrder) {
      start = toMin(b.jamMulai);
      end = start + Number(tr.durasi_menit);
      if (status !== 'Batal') {
        await assertSlotValid(conn, { idDokter: b.idDokter, idPasien: b.idPasien, tanggal: b.tanggal, start, end, allowPast });
      }
    }

    let hargaProduk = null;
    if (b.idProduct) {
      const [[prod]] = await conn.query('SELECT nama_produk, stok, harga FROM skincare_products WHERE id_product = ? FOR UPDATE', [b.idProduct]);
      if (!prod) throw new HttpError(400, 'Produk tidak ditemukan');
      if (status !== 'Batal') {
        if (qty > prod.stok) throw new HttpError(400, `Stok "${prod.nama_produk}" tidak mencukupi (tersisa ${prod.stok} pcs, diminta ${qty})`);
        await conn.query('UPDATE skincare_products SET stok = stok - ? WHERE id_product = ?', [qty, b.idProduct]);
      }
      hargaProduk = Number(prod.harga);
    }
    const hargaTreatment = tr ? Number(tr.harga) : null;
    const dikirim = isOrder && k.ambil === 'Kirim ke alamat';
    const ongkir = dikirim ? tarifKirim(b.wilayah) : 0;
    const subtotal = (hargaTreatment || 0) + (hargaProduk ? hargaProduk * qty : 0);
    const pot = await hitungPotongan(conn, { idPasien: b.idPasien, subtotal, kode: b.kodeVoucher, pakaiPoin: b.pakaiPoin }, 'FOR UPDATE');
    const total = subtotal - pot.diskon + ongkir;

    const [ins] = await conn.query(
      `INSERT INTO transactions
       (kode_invoice, id_pasien, id_dokter, id_treatment, id_product, qty_product, tanggal_transaksi, jam_mulai, jam_selesai,
        harga_treatment, harga_produk, total_bayar, metode_bayar, status, status_bayar, catatan, sumber,
        nama_kontak, hp_kontak, alamat_kirim, metode_ambil, ongkir, wilayah_kirim)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`TMP-${crypto.randomUUID()}`, b.idPasien, isOrder ? null : b.idDokter, isOrder ? null : b.idTreatment, b.idProduct || null, qty, b.tanggal,
       isOrder ? null : fromMin(start), isOrder ? null : fromMin(end), hargaTreatment, hargaProduk, total, metode, status, statusBayar,
       text(b.catatan).slice(0, 255) || null, b.sumber || 'admin',
       k.nama || null, k.hp || null, k.alamat || null, k.ambil || null, ongkir, dikirim ? b.wilayah : null]);
    const kode = `${isOrder ? 'ORD' : 'INV'}-${b.tanggal.replace(/-/g, '')}-${String(ins.insertId).padStart(4, '0')}`;
    await conn.query('UPDATE transactions SET kode_invoice = ? WHERE id_transaction = ?', [kode, ins.insertId]);
    if (pot.diskon) await conn.query('UPDATE transactions SET kode_voucher = ?, diskon = ?, poin_dipakai = ? WHERE id_transaction = ?', [pot.voucher, pot.diskon, pot.poinDipakai, ins.insertId]);

    await conn.commit();
    const [[trx]] = await pool.query(`${TX_SELECT} WHERE t.id_transaction = ?`, [ins.insertId]);
    if (status !== 'Batal') {
      await kirim(b.idPasien, isOrder ? 'Pesanan dibuat' : 'Booking berhasil',
        isOrder ? `Pesanan ${kode} sudah kami terima.` : `Booking ${kode} untuk ${b.tanggal} pukul ${fromMin(start)} sudah tercatat.`);
    }
    return trx;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// ============================================================
//  UBAH STATUS (+ sinkron stok + cek bentrok saat diaktifkan lagi)
//  Status yang boleh dipakai mengikuti JENIS transaksi (lihat statusesFor).
// ============================================================

/** Efek samping perubahan status di dalam transaksi DB yang sedang berjalan: validasi, stok, cek bentrok. */
async function applyStatusEffects(conn, trx, status) {
  if (!C.STATUS_LIST.includes(status)) throw new HttpError(400, 'Status tidak valid');
  if (!statusesFor(trx).includes(status)) {
    throw new HttpError(400, `Status "${status}" tidak berlaku untuk ${trx.id_treatment ? 'booking treatment' : 'pesanan produk'}${trx.id_treatment || trx.metode_ambil === 'Kirim ke alamat' ? '' : ' yang diambil di klinik'}.`);
  }
  if (trx.status === status) return;
  const tanggal = String(trx.tanggal_transaksi).slice(0, 10);
  if (status === 'Selesai' && trx.id_treatment && tanggal > todayLocal()) {
    throw new HttpError(400, `Treatment baru bisa diselesaikan pada tanggal jadwalnya (${tanggal}).`);
  }
  // stok
  if (trx.id_product && trx.qty_product > 0) {
    if (trx.status !== 'Batal' && status === 'Batal') {
      await conn.query('UPDATE skincare_products SET stok = stok + ? WHERE id_product = ?', [trx.qty_product, trx.id_product]);
    } else if (trx.status === 'Batal' && status !== 'Batal') {
      const [[prod]] = await conn.query('SELECT nama_produk, stok FROM skincare_products WHERE id_product = ? FOR UPDATE', [trx.id_product]);
      if (!prod || prod.stok < trx.qty_product) throw new HttpError(400, `Stok "${prod?.nama_produk || 'produk'}" tidak cukup untuk mengaktifkan kembali transaksi ini`);
      await conn.query('UPDATE skincare_products SET stok = stok - ? WHERE id_product = ?', [trx.qty_product, trx.id_product]);
    }
  }
  // mengaktifkan kembali booking yang dibatalkan: jamnya mungkin sudah diambil orang lain
  if (trx.status === 'Batal' && status !== 'Batal' && trx.jam_mulai) {
    await conn.query('SELECT id_user FROM users WHERE id_user = ? FOR UPDATE', [trx.id_dokter]);
    await assertNoClash(conn, {
      idDokter: trx.id_dokter, idPasien: trx.id_pasien, tanggal,
      start: toMin(trx.jam_mulai), end: toMin(trx.jam_selesai), excludeId: trx.id_transaction,
    });
  }
}

//  opts: { pasienId, dokterId } membatasi kepemilikan; patientCancel = aturan pembatalan pasien
async function setTransactionStatus(id, status, opts = {}) {
  if (!C.STATUS_LIST.includes(status)) throw new HttpError(400, 'Status tidak valid');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[trx]] = await conn.query('SELECT * FROM transactions WHERE id_transaction = ? FOR UPDATE', [id]);
    if (!trx) throw new HttpError(404, 'Transaksi tidak ditemukan');
    if (opts.pasienId && trx.id_pasien !== opts.pasienId) throw new HttpError(404, 'Transaksi tidak ditemukan');
    if (opts.dokterId && trx.id_dokter !== opts.dokterId) throw new HttpError(404, 'Transaksi tidak ditemukan');

    const tanggal = String(trx.tanggal_transaksi).slice(0, 10);

    if (opts.patientCancel) {
      if (status !== 'Batal') throw new HttpError(403, 'Pasien hanya dapat membatalkan booking.');
      if (!['Reservasi', 'Diproses'].includes(trx.status)) {
        throw new HttpError(400, trx.status === 'Dikirim'
          ? 'Pesanan sudah dikirim dan tidak dapat dibatalkan online. Silakan hubungi klinik.'
          : 'Hanya booking/pesanan yang belum diproses lebih lanjut yang dapat dibatalkan.');
      }
      if (trx.status_bayar === 'Lunas') {
        throw new HttpError(400, 'Pembayaran sudah tercatat lunas. Untuk pembatalan dan pengembalian dana, silakan hubungi klinik.');
      }
      if (trx.jam_mulai) {
        const today = todayLocal();
        const startMin = toMin(trx.jam_mulai);
        if (tanggal < today || (tanggal === today && startMin < nowMinutes() + C.cancelLeadMin)) {
          throw new HttpError(400, `Pembatalan online maksimal ${C.cancelLeadMin / 60} jam sebelum jadwal. Silakan hubungi klinik.`);
        }
      }
    }

    await applyStatusEffects(conn, trx, status);

    const sets = ['status = ?'];
    const params = [status];
    if (status === 'Selesai' && trx.status_bayar !== 'Lunas') { sets.push("status_bayar = 'Lunas'", 'dibayar_pada = ?'); params.push(nowStamp()); } // selesai = sudah dibayar
    if (opts.catatanDokter !== undefined) { sets.push('catatan_dokter = ?'); params.push(text(opts.catatanDokter) || null); }
    params.push(id);
    await conn.query(`UPDATE transactions SET ${sets.join(', ')} WHERE id_transaction = ?`, params);
    await conn.commit();
    if (trx.status !== status && !opts.patientCancel && ['Selesai', 'Batal', 'Dikirim'].includes(status)) {
      const teks = { Selesai: ['Terima kasih!', `${trx.kode_invoice} sudah selesai. Jangan lupa beri ulasan.`], Batal: ['Dibatalkan', `${trx.kode_invoice} dibatalkan.`], Dikirim: ['Pesanan dikirim', `${trx.kode_invoice} sedang dalam pengiriman.`] }[status];
      await kirim(trx.id_pasien, teks[0], teks[1]);
    }
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// ============================================================
//  UPDATE PESANAN (admin): data pemesan, alamat/pengambilan, pembayaran, status, dan jadwal
//  Qty/produk/treatment tidak diubah di sini (memengaruhi stok & harga) -> batalkan lalu buat ulang.
// ============================================================
async function updateTransaction(id, p) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[trx]] = await conn.query('SELECT * FROM transactions WHERE id_transaction = ? FOR UPDATE', [id]);
    if (!trx) throw new HttpError(404, 'Transaksi tidak ditemukan');
    const isOrder = !trx.id_treatment;
    const sets = [];
    const params = [];
    const put = (col, val) => { sets.push(`${col} = ?`); params.push(val); };

    // --- data pemesan
    if (p.nama_kontak !== undefined) put('nama_kontak', need(p.nama_kontak, 'Nama pemesan').slice(0, 100));
    if (p.hp_kontak !== undefined) {
      const hp = need(p.hp_kontak, 'No. HP');
      if (!isPhone(hp)) throw new HttpError(400, 'No. HP tidak valid (contoh: 081234567890)');
      put('hp_kontak', normPhone(hp));
    }
    if (p.catatan !== undefined) put('catatan', text(p.catatan).slice(0, 255) || null);

    // --- pengambilan & alamat (khusus pesanan produk)
    let ambil = trx.metode_ambil;
    if (isOrder) {
      if (p.metode_ambil !== undefined) {
        if (!['Ambil di klinik', 'Kirim ke alamat'].includes(p.metode_ambil)) throw new HttpError(400, 'Metode pengambilan tidak valid');
        ambil = p.metode_ambil;
        put('metode_ambil', ambil);
      }
      const alamat = p.alamat_kirim !== undefined ? text(p.alamat_kirim).slice(0, 255) : (trx.alamat_kirim || '');
      if (ambil === 'Kirim ke alamat' && alamat.length < 10) throw new HttpError(400, 'Alamat pengiriman wajib diisi lengkap');
      if (p.alamat_kirim !== undefined) put('alamat_kirim', alamat || null);
      if (p.kurir !== undefined) put('kurir', text(p.kurir).slice(0, 50) || null);
      if (p.no_resi !== undefined) put('no_resi', text(p.no_resi).slice(0, 80) || null);

      // ongkir ikut berubah bila pengambilan atau wilayah diganti
      const gantiAmbil = ambil !== trx.metode_ambil;
      const gantiWilayah = !!p.wilayah_kirim && p.wilayah_kirim !== trx.wilayah_kirim;
      if (gantiAmbil || (gantiWilayah && ambil === 'Kirim ke alamat')) {
        const wilayah = ambil === 'Kirim ke alamat' ? (p.wilayah_kirim || trx.wilayah_kirim) : null;
        const ongkir = wilayah || ambil === 'Kirim ke alamat' ? tarifKirim(wilayah) : 0;
        const selisih = ongkir - Number(trx.ongkir || 0);
        if (selisih !== 0 && trx.status_bayar === 'Lunas') throw new HttpError(400, 'Pesanan sudah Lunas, ongkir tidak bisa diubah.');
        put('ongkir', ongkir); put('wilayah_kirim', wilayah); put('total_bayar', Number(trx.total_bayar) + selisih);
      }
    }

    // --- pembayaran (dipisah dari status pesanan)
    if (p.metode_bayar !== undefined) {
      if (!C.PAYMENT_LIST.includes(p.metode_bayar)) throw new HttpError(400, 'Metode pembayaran tidak valid');
      put('metode_bayar', p.metode_bayar);
    }
    const newStatus = p.status !== undefined ? p.status : trx.status;
    let newBayar = p.status_bayar !== undefined ? p.status_bayar : trx.status_bayar;
    if (!C.PAYMENT_STATUS_LIST.includes(newBayar)) throw new HttpError(400, 'Status pembayaran tidak valid');
    if (newStatus === 'Selesai') {
      if (p.status_bayar === 'Belum Bayar') throw new HttpError(400, 'Transaksi berstatus Selesai harus Lunas. Ubah status pesanan terlebih dahulu bila pembayaran belum diterima.');
      newBayar = 'Lunas';
    }
    if (newBayar !== trx.status_bayar) {
      put('status_bayar', newBayar);
      put('dibayar_pada', newBayar === 'Lunas' ? nowStamp() : null);
      if (newBayar !== 'Lunas') put('uang_diterima', null);
    }

    // --- jadwal (hanya booking treatment yang masih Reservasi)
    const curDate = String(trx.tanggal_transaksi).slice(0, 10);
    const curStart = trx.jam_mulai ? String(trx.jam_mulai).slice(0, 5) : '';
    const nextDate = p.tanggal ? text(p.tanggal) : curDate;
    const nextDoc = p.id_dokter ? int(p.id_dokter, 'Dokter', { min: 1 }) : trx.id_dokter;
    const nextStart = p.jam_mulai ? text(p.jam_mulai).slice(0, 5) : curStart;
    const rescheduled = !isOrder && (nextDate !== curDate || nextDoc !== trx.id_dokter || nextStart !== curStart);
    if (rescheduled) {
      if (newStatus !== 'Reservasi') throw new HttpError(400, 'Jadwal hanya dapat diubah untuk booking berstatus Reservasi.');
      if (!isDate(nextDate)) throw new HttpError(400, 'Tanggal tidak valid');
      if (!isTime(nextStart)) throw new HttpError(400, 'Jam booking wajib dipilih');
      const [[dokter]] = await conn.query("SELECT id_user FROM users WHERE id_user = ? AND role = 'dokter' FOR UPDATE", [nextDoc]);
      if (!dokter) throw new HttpError(400, 'Dokter tidak ditemukan');
      const [[tr]] = await conn.query('SELECT durasi_menit FROM treatments WHERE id_treatment = ?', [trx.id_treatment]);
      const start = toMin(nextStart);
      const end = start + Number(tr.durasi_menit);
      await assertSlotValid(conn, { idDokter: nextDoc, idPasien: trx.id_pasien, tanggal: nextDate, start, end, allowPast: true, excludeId: trx.id_transaction });
      put('tanggal_transaksi', nextDate); put('id_dokter', nextDoc); put('jam_mulai', fromMin(start)); put('jam_selesai', fromMin(end));
    }

    // --- status (stok & bentrok ditangani di applyStatusEffects)
    if (newStatus !== trx.status) {
      await applyStatusEffects(conn, { ...trx, metode_ambil: ambil }, newStatus);
      put('status', newStatus);
    } else if (!statusesFor({ ...trx, metode_ambil: ambil }).includes(trx.status)) {
      throw new HttpError(400, `Status "${trx.status}" tidak berlaku untuk pengambilan "${ambil}". Ubah status pesanan juga.`);
    }

    if (sets.length) {
      params.push(id);
      await conn.query(`UPDATE transactions SET ${sets.join(', ')} WHERE id_transaction = ?`, params);
    }
    await conn.commit();
    const [[row]] = await pool.query(`${TX_SELECT} WHERE t.id_transaction = ?`, [id]);
    return row;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// ============================================================
//  UBAH JADWAL oleh pasien (batas waktu sama dengan pembatalan)
// ============================================================
async function reschedulePatient(id, idPasien, p) {
  const tanggal = text(p.tanggal);
  const jam = text(p.jam_mulai).slice(0, 5);
  if (!isDate(tanggal)) throw new HttpError(400, 'Tanggal baru wajib dipilih');
  if (!isTime(jam)) throw new HttpError(400, 'Jam baru wajib dipilih');
  const idDokter = int(p.id_dokter, 'Dokter', { min: 1 });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[trx]] = await conn.query('SELECT * FROM transactions WHERE id_transaction = ? FOR UPDATE', [id]);
    if (!trx || trx.id_pasien !== idPasien) throw new HttpError(404, 'Booking tidak ditemukan');
    if (!trx.id_treatment || trx.status !== 'Reservasi') throw new HttpError(400, 'Hanya booking treatment berstatus Reservasi yang bisa diubah jadwalnya.');
    const lama = String(trx.tanggal_transaksi).slice(0, 10);
    const today = todayLocal();
    if (lama < today || (lama === today && toMin(trx.jam_mulai) < nowMinutes() + C.cancelLeadMin)) {
      throw new HttpError(400, `Ubah jadwal maksimal ${C.cancelLeadMin / 60} jam sebelum jadwal. Silakan hubungi klinik.`);
    }
    const [[dokter]] = await conn.query("SELECT id_user FROM users WHERE id_user = ? AND role = 'dokter' FOR UPDATE", [idDokter]);
    if (!dokter) throw new HttpError(400, 'Dokter tidak ditemukan');
    const start = toMin(jam);
    const end = start + (toMin(trx.jam_selesai) - toMin(trx.jam_mulai));
    await assertSlotValid(conn, { idDokter, idPasien, tanggal, start, end, allowPast: false, excludeId: trx.id_transaction });
    await conn.query(
      'UPDATE transactions SET tanggal_transaksi = ?, id_dokter = ?, jam_mulai = ?, jam_selesai = ?, dijadwal_ulang_pada = ?, diingatkan_pada = NULL WHERE id_transaction = ?',
      [tanggal, idDokter, fromMin(start), fromMin(end), nowStamp(), id]);
    await conn.commit();
    await kirim(idPasien, 'Jadwal diubah', `Jadwal ${trx.kode_invoice} kini ${tanggal} pukul ${fromMin(start)}.`);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// ============================================================
//  JADWAL PRAKTIK & LIBUR DOKTER
// ============================================================
async function getSchedule(dokterId) {
  const [jadwal] = await pool.query(
    `SELECT hari, TIME_FORMAT(jam_mulai, '%H:%i') AS jam_mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS jam_selesai
     FROM jadwal_dokter WHERE id_dokter = ? ORDER BY hari, jam_mulai`, [dokterId]);
  const [libur] = await pool.query(
    'SELECT id_libur, tanggal, keterangan FROM libur_dokter WHERE id_dokter = ? AND tanggal >= ? ORDER BY tanggal', [dokterId, todayLocal()]);
  return { jadwal, libur };
}

/** Simpan jadwal mingguan (menggantikan yang lama). days = [{hari, jam_mulai, jam_selesai}] hanya untuk hari kerja */
async function saveSchedule(dokterId, days) {
  if (!Array.isArray(days)) throw new HttpError(400, 'Format jadwal tidak valid');
  const seen = new Set();
  const rows = days.map((d) => {
    const hari = int(d.hari, 'Hari', { min: 0 });
    if (hari > 6) throw new HttpError(400, 'Hari tidak valid');
    if (seen.has(hari)) throw new HttpError(400, `Hari ${DAY_NAMES[hari]} terdaftar dua kali`);
    seen.add(hari);
    if (!isTime(d.jam_mulai) || !isTime(d.jam_selesai)) throw new HttpError(400, `Jam ${DAY_NAMES[hari]} tidak valid`);
    if (toMin(d.jam_mulai) >= toMin(d.jam_selesai)) throw new HttpError(400, `Jam selesai hari ${DAY_NAMES[hari]} harus setelah jam mulai`);
    return [dokterId, hari, `${String(d.jam_mulai).slice(0, 5)}:00`, `${String(d.jam_selesai).slice(0, 5)}:00`];
  });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM jadwal_dokter WHERE id_dokter = ?', [dokterId]);
    if (rows.length) await conn.query('INSERT INTO jadwal_dokter (id_dokter, hari, jam_mulai, jam_selesai) VALUES ?', [rows]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  // peringatan: booking mendatang yang kini berada di luar jadwal baru
  const [future] = await pool.query(
    `SELECT DATE(tanggal_transaksi) AS tgl, TIME_FORMAT(jam_mulai, '%H:%i') AS mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS selesai
     FROM transactions WHERE id_dokter = ? AND status = 'Reservasi' AND DATE(tanggal_transaksi) >= ? AND jam_mulai IS NOT NULL`,
    [dokterId, todayLocal()]);
  const conflicts = future.filter((f) => {
    const dayRows = rows.filter((r) => r[1] === weekdayOf(String(f.tgl).slice(0, 10)));
    return !dayRows.some((r) => toMin(f.mulai) >= toMin(r[2]) && toMin(f.selesai) <= toMin(r[3]));
  }).length;
  return { conflicts };
}

async function addLibur(dokterId, tanggal, keterangan) {
  if (!isDate(tanggal)) throw new HttpError(400, 'Tanggal libur tidak valid');
  if (tanggal < todayLocal()) throw new HttpError(400, 'Tanggal libur tidak boleh di masa lalu');
  const [[c]] = await pool.query(
    "SELECT COUNT(*) AS n FROM transactions WHERE id_dokter = ? AND DATE(tanggal_transaksi) = ? AND status <> 'Batal' AND jam_mulai IS NOT NULL",
    [dokterId, tanggal]);
  if (c.n > 0) throw new HttpError(409, `Ada ${c.n} booking aktif pada tanggal tersebut. Batalkan atau jadwalkan ulang booking itu terlebih dahulu.`);
  const [dup] = await pool.query('SELECT 1 FROM libur_dokter WHERE id_dokter = ? AND tanggal = ?', [dokterId, tanggal]);
  if (dup.length) throw new HttpError(409, 'Tanggal tersebut sudah ditandai libur');
  await pool.query('INSERT INTO libur_dokter (id_dokter, tanggal, keterangan) VALUES (?, ?, ?)', [dokterId, tanggal, text(keterangan).slice(0, 150) || null]);
}
async function deleteLibur(dokterId, idLibur) {
  const [r] = await pool.query('DELETE FROM libur_dokter WHERE id_libur = ? AND id_dokter = ?', [idLibur, dokterId]);
  if (!r.affectedRows) throw new HttpError(404, 'Data libur tidak ditemukan');
}

// ============================================================
//  AGENDA HARIAN (admin): semua dokter + booking pada 1 tanggal
// ============================================================
async function buildAgenda(date) {
  if (!isDate(date)) throw new HttpError(400, 'Tanggal tidak valid');
  const doctors = await listDoctors();
  const [blocks] = await pool.query(
    `SELECT id_dokter, TIME_FORMAT(jam_mulai, '%H:%i') AS mulai, TIME_FORMAT(jam_selesai, '%H:%i') AS selesai
     FROM jadwal_dokter WHERE hari = ? ORDER BY jam_mulai`, [weekdayOf(date)]);
  const [libur] = await pool.query('SELECT id_dokter, keterangan FROM libur_dokter WHERE tanggal = ?', [date]);
  const [bookings] = await pool.query(
    `${TX_SELECT} WHERE DATE(t.tanggal_transaksi) = ? AND t.status <> 'Batal' ORDER BY t.jam_mulai ASC, t.id_transaction ASC`, [date]);
  return {
    date, hari: DAY_NAMES[weekdayOf(date)],
    doctors: doctors.map((d) => ({
      ...d,
      blocks: blocks.filter((b) => b.id_dokter === d.id_user),
      libur: libur.find((l) => l.id_dokter === d.id_user) || null,
      bookings: bookings.filter((b) => b.id_dokter === d.id_user),
    })),
  };
}

module.exports = {
  DAY_NAMES, listDoctors, buildAvailability, createBooking, setTransactionStatus, updateTransaction, statusesFor,
  getSchedule, saveSchedule, reschedulePatient, addLibur, deleteLibur, buildAgenda, seedDefaultSchedule,
};
