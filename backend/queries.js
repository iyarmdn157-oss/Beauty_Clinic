// SELECT transaksi lengkap (JOIN 4 tabel) — dipakai admin, dokter, pasien, dan laporan
const TX_SELECT = `
  SELECT t.id_transaction, t.kode_invoice, t.id_pasien, t.id_dokter, t.id_treatment, t.id_product,
         t.qty_product, t.tanggal_transaksi,
         TIME_FORMAT(t.jam_mulai, '%H:%i')   AS jam_mulai,
         TIME_FORMAT(t.jam_selesai, '%H:%i') AS jam_selesai,
         t.total_bayar, t.status, t.status_bayar, t.metode_bayar, t.kanal_bayar, t.dibayar_pada, t.uang_diterima, t.midtrans_order_id, t.catatan, t.catatan_dokter, t.sumber,
         t.nama_kontak, t.hp_kontak, t.alamat_kirim, t.metode_ambil, t.ongkir, t.wilayah_kirim, t.kurir, t.no_resi, t.diingatkan_pada, t.kode_voucher, t.diskon, t.poin_dipakai, t.dijadwal_ulang_pada,
         COALESCE(t.harga_treatment, tr.harga) AS harga_treatment,
         COALESCE(t.harga_produk, sp.harga)    AS harga_produk,
         COALESCE(t.nama_kontak, p.nama_lengkap) AS nama_pasien,
         COALESCE(t.hp_kontak, p.no_hp) AS hp_pasien, p.email AS email_pasien, p.tamu AS akun_tamu,
         COALESCE(d.nama_lengkap, '-') AS nama_dokter, d.spesialisasi AS spesialisasi_dokter,
         COALESCE(tr.nama_treatment, 'Pembelian Skincare') AS nama_treatment,
         COALESCE(tr.kategori, 'Skincare') AS kategori_treatment, COALESCE(tr.durasi_menit, 0) AS durasi_menit,
         sp.nama_produk
  FROM transactions t
  JOIN users p ON t.id_pasien = p.id_user
  LEFT JOIN users d ON t.id_dokter = d.id_user
  LEFT JOIN treatments tr ON t.id_treatment = tr.id_treatment
  LEFT JOIN skincare_products sp ON t.id_product = sp.id_product`;

const TX_ORDER_ASC = 'ORDER BY t.tanggal_transaksi ASC, t.jam_mulai ASC, t.id_transaction ASC';
const TX_ORDER_DESC = 'ORDER BY t.tanggal_transaksi DESC, t.jam_mulai DESC, t.id_transaction DESC';

module.exports = { TX_SELECT, TX_ORDER_ASC, TX_ORDER_DESC };
