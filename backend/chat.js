// Chatbot konsultasi kulit & informasi klinik (berbasis aturan, tanpa API berbayar).
// Jawaban diambil LANGSUNG dari database: treatments, skincare_products, dokter, vouchers, dan faq.
const pool = require('./db');
const C = require('./config');
const { HttpError, todayLocal } = require('./helpers');

const enabled = () => true; // tidak butuh API key

let cache = { at: 0, data: null };
async function safeQuery(sql, params = []) {
  try {
    const [rows] = await pool.query(sql, params);
    return rows;
  } catch {
    return [];
  }
}
async function loadCatalog() {
  if (cache.data && Date.now() - cache.at < 60 * 1000) return cache.data;
  const today = todayLocal();
  const [treatments, products, doctors, vouchers, faqs] = await Promise.all([
    safeQuery('SELECT id_treatment, nama_treatment, kategori, durasi_menit, harga, deskripsi, manfaat FROM treatments ORDER BY id_treatment'),
    safeQuery('SELECT id_product, nama_produk, kategori, stok, harga, deskripsi, komposisi FROM skincare_products ORDER BY id_product'),
    safeQuery("SELECT id_user, nama_lengkap, spesialisasi FROM users WHERE role = 'dokter' ORDER BY nama_lengkap"),
    safeQuery(
      `SELECT v.kode, v.judul, v.tipe, v.nilai, v.min_belanja, v.maks_potongan, v.berlaku_sampai
       FROM vouchers v
       WHERE v.aktif = 1
         AND (v.berlaku_sampai IS NULL OR v.berlaku_sampai >= ?)
         AND (v.kuota = 0 OR v.kuota > (SELECT COUNT(*) FROM transactions t WHERE t.kode_voucher = v.kode AND t.status <> 'Batal'))
       ORDER BY v.id_voucher DESC`,
      [today],
    ),
    safeQuery('SELECT id_faq, pertanyaan, jawaban FROM faq WHERE aktif = 1 ORDER BY urutan ASC, id_faq ASC'),
  ]);
  cache = { at: Date.now(), data: { treatments, products, doctors, vouchers, faqs } };
  return cache.data;
}

// keluhan: "tanya" = kata dari pasien, "cari" = kata yang dicocokkan dengan katalog. Silakan tambah sendiri.
const KELUHAN = [
  { nama: 'jerawat', tanya: /jerawat|beruntus|bruntus|breakout/, cari: ['jerawat', 'acne', 'salicylic'] },
  { nama: 'flek atau bekas noda', tanya: /flek|noda|bekas|melasma|hitam/, cari: ['flek', 'noda', 'bekas', 'pigment', 'mencerahkan'] },
  { nama: 'kulit kusam', tanya: /kusam|cerah|glowing/, cari: ['kusam', 'cerah', 'brightening', 'glow', 'vitamin c'] },
  { nama: 'kulit kering', tanya: /kering|mengelupas|dehidrasi/, cari: ['kering', 'lembap', 'lembab', 'hydra', 'moistur', 'hyaluronic'] },
  { nama: 'kulit berminyak atau komedo', tanya: /minyak|komedo|pori/, cari: ['minyak', 'komedo', 'pori', 'sebum', 'oil'] },
  { nama: 'tanda penuaan', tanya: /kerut|keriput|garis halus|kendur|penuaan|aging/, cari: ['kerut', 'kencang', 'penuaan', 'aging', 'collagen', 'kolagen'] },
];

const BAHAYA = /luka.{0,20}(tidak|tak|nggak|gak|ga|belum) sembuh|tahi lalat|berdarah|bengkak|nyeri (hebat|sekali|banget)|sakit (sekali|banget)|nanah.{0,20}menyebar|menyebar.{0,20}nanah|demam|sesak|melepuh/;
const RISIKO_KATA = '(hamil|menyusui|alergi|sensitif|isotretinoin|tretinoin|retinoid|obat (dari )?dokter)';
const RISIKO = new RegExp(RISIKO_KATA);
const SANGKALAN = new RegExp(`\\b(tidak|tak|tdk|nggak|enggak|gak|ga|bukan|belum)\\s+((sedang|lagi|ada|punya|pakai|memakai)\\s+)*${RISIKO_KATA}(\\s*(,|/|dan|atau|maupun)\\s*${RISIKO_KATA})*`, 'g');

const TANDA_TANYA_AMAN = 'Sebelum saya beri rekomendasi';
const TANYA_AMAN = `${TANDA_TANYA_AMAN}: apakah Anda sedang hamil/menyusui, punya alergi atau kulit sensitif, atau sedang memakai obat dokter untuk kulit? Jawab "ya" atau "tidak".`;
const KE_DOKTER = 'Demi keamanan kulit Anda (karena ada kondisi sensitif, alergi, hamil/menyusui, atau obat dokter), saya tidak bisa memberi rekomendasi treatment/produk otomatis.\n- Konsultasikan langsung dengan dokter lewat Booking Online\n- Atau chat admin via WhatsApp di bawah\n- Klik ikon ↺ di atas untuk mulai topik baru';

/** Rapikan riwayat chat dari browser: batasi jumlah/panjang, wajib diakhiri pesan user */
function cleanMessages(input) {
  if (!Array.isArray(input) || !input.length) throw new HttpError(400, 'Pesan kosong');
  const msgs = input.slice(-12)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 800) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new HttpError(400, 'Pesan terakhir harus dari pengguna');
  return msgs;
}

const jawab = (reply, rekomendasi = [], extra = {}) => ({ reply, rekomendasi, ...extra });
const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
const STOP_WORDS = new Set([
  'yang', 'dan', 'atau', 'apa', 'saja', 'aja', 'bisa', 'ada', 'cara', 'untuk', 'dengan', 'saya', 'aku',
  'mau', 'ingin', 'tolong', 'min', 'kak', 'dok', 'nya', 'ini', 'itu', 'di', 'ke', 'dari', 'bagaimana',
  'gimana', 'apakah', 'kapan', 'dimana', 'berapa', 'ya', 'dong', 'nih', 'sih', 'paling', 'mana',
  'lebih', 'kurang', 'banget', 'bgt', 'cocok', 'bagus', 'terbaik', 'rekomendasi', 'sarankan', 'pilih',
  'murah', 'termurah', 'mahal', 'termahal', 'terjangkau',
]);

function kataKunci(teks) {
  return String(teks || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function cocokKata(sumber, kata) {
  return new RegExp(`\\b(di|me|mem|men|meng|ber|ter|pe)?${kata}`).test(sumber);
}

function cariFaq(faqs, teks) {
  const words = kataKunci(teks);
  if (!words.length || !faqs.length) return null;
  let terbaik = null;
  let skorMax = 0;
  for (const f of faqs) {
    const q = f.pertanyaan.toLowerCase();
    const a = f.jawaban.toLowerCase();
    let skor = 0;
    for (const w of words) {
      if (cocokKata(q, w)) skor += 2;
      else if (cocokKata(a, w)) skor += 0.5;
    }
    if (skor > skorMax) { skorMax = skor; terbaik = f; }
  }
  return skorMax >= 2 ? terbaik : null;
}

// sapaan mengikuti jam Indonesia bagian barat (WIB)
function salam() {
  const jam = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(new Date()));
  if (jam >= 4 && jam < 11) return 'Selamat pagi';
  if (jam >= 11 && jam < 15) return 'Selamat siang';
  if (jam >= 15 && jam < 18) return 'Selamat sore';
  return 'Selamat malam';
}

const SAPAAN = /^(halo+|hallo+|hai+|hi|hello|pagi|siang|sore|malam|selamat (pagi|siang|sore|malam)|permisi|ass?alamu ?'?alaikum)([\s,]+(kak|min|admin|dok))?[\s!.?]*$/;
const TERIMA_KASIH = /terima ?kasih|makasih|makasi|trims|thanks|thank you|tengkyu/;
const TANYA_HARGA = /harga|biaya|tarif|berapa(an)? (ya|sih|harganya)/;
const TANYA_JADWAL = /jadwal|jam praktik|jam praktek|dokternya|dokter siapa/;
const TANYA_PROMO = /promo|voucher|vocher|diskon|kupon|potongan|hemat/;
const TANYA_DOKTER = /siapa dokter|daftar dokter|dokter apa|dokter mana|tim dokter|spesialis/;
const TANYA_ONGKIR = /ongkir|ongkos kirim|wilayah kirim|tarif kirim|pengiriman|ekspedisi|kurir|resi/;
const TANYA_POIN = /\bpoin\b|member|reward/;
const TANYA_STOK = /\bstok\b|ready|tersedia|habis/;
const TANYA_LIST_TR = /(daftar|semua|apa saja|pilihan|macam|jenis).{0,15}treatment|treatment.{0,12}(apa saja|apa aja|tersedia)/;
const TANYA_LIST_PR = /(daftar|semua|apa saja|pilihan|macam|jenis).{0,15}(skincare|produk)|(skincare|produk).{0,12}(apa saja|apa aja|tersedia)/;
const TANYA_ALAMAT = /alamat|lokasi|dimana|di mana|daerah mana|posisi klinik|nomor|kontak|whatsapp|\bwa\b/;
const TANYA_MURAH = /murah|termurah|terjangkau|budget|hemat harga|paling rendah|ekonomis/;
const TANYA_MAHAL = /mahal|termahal|paling tinggi|premium banget/;

/** Jawaban ringkas dari database: sapaan, promo, dokter, ongkir, stok, katalog, dan FAQ */
async function obrolan(teks, adaRisiko) {
  if (BAHAYA.test(teks)) return null;
  const adaKeluhan = KELUHAN.some((k) => k.tanya.test(teks));

  if (SAPAAN.test(teks)) {
    const awal = /alaikum/.test(teks) ? 'Waalaikumsalam. ' : '';
    return jawab(`${awal}${salam()}! Saya asisten ${C.chat.clinicName}.\nSaya bisa bantu info:\n- Rekomendasi treatment & skincare\n- Harga, stok, & promo aktif\n- Jam buka, dokter, & cara booking`);
  }
  if (TERIMA_KASIH.test(teks) && !adaKeluhan) {
    return jawab(`Sama-sama! Semoga kulit Anda makin sehat. Sampai jumpa di ${C.chat.clinicName}.`);
  }

  const cat = await loadCatalog();

  // Item katalog yang disebut langsung oleh pengguna
  const disebutTr = cat.treatments.filter((t) => teks.includes(t.nama_treatment.toLowerCase()));
  const disebutPr = cat.products.filter((p) => teks.includes(p.nama_produk.toLowerCase()));
  if ((disebutTr.length || disebutPr.length) && !adaKeluhan) {
    const baris = [
      ...disebutTr.map((t) => `- ${t.nama_treatment}: ${rp(t.harga)} (${t.durasi_menit} menit)`),
      ...disebutPr.map((p) => `- ${p.nama_produk}: ${rp(p.harga)} · ${p.stok > 0 ? `stok ${p.stok}` : 'habis'}`),
    ];
    const recs = adaRisiko ? [] : [
      ...disebutTr.map((t) => ({ tipe: 'treatment', id: t.id_treatment, nama: t.nama_treatment, harga: Number(t.harga) })),
      ...disebutPr.filter((p) => p.stok > 0).map((p) => ({ tipe: 'produk', id: p.id_product, nama: p.nama_produk, harga: Number(p.harga) })),
    ].slice(0, 4);
    return jawab(`Info yang Anda cari:\n${baris.join('\n')}`, recs);
  }

  if (TANYA_PROMO.test(teks)) {
    if (!cat.vouchers.length) return jawab('Saat ini belum ada voucher promo aktif. Pantau terus beranda kami ya!');
    const baris = cat.vouchers.slice(0, 4).map((v) => {
      const pot = v.tipe === 'persen' ? `${Number(v.nilai)}%` : rp(v.nilai);
      const min = Number(v.min_belanja) > 0 ? ` (min. ${rp(v.min_belanja)})` : '';
      return `- ${v.kode}: potongan ${pot}${min}`;
    });
    return jawab(`Promo aktif saat ini:\n${baris.join('\n')}\nMasukkan kodenya saat booking atau pesan skincare.`);
  }

  if (TANYA_MURAH.test(teks) || TANYA_MAHAL.test(teks)) {
    const cariMahal = TANYA_MAHAL.test(teks) && !TANYA_MURAH.test(teks);
    const sortFn = (a, b) => (cariMahal ? Number(b.harga) - Number(a.harga) : Number(a.harga) - Number(b.harga));
    const trList = [...cat.treatments].sort(sortFn);
    const prList = cat.products.filter((p) => p.stok > 0).sort(sortFn);
    const baris = [];
    const recs = [];
    if (trList[0]) {
      const t = trList[0];
      baris.push(`- Treatment: ${t.nama_treatment} (${rp(t.harga)})`);
      recs.push({ tipe: 'treatment', id: t.id_treatment, nama: t.nama_treatment, harga: Number(t.harga) });
    }
    if (prList[0]) {
      const p = prList[0];
      baris.push(`- Skincare: ${p.nama_produk} (${rp(p.harga)}, stok ${p.stok})`);
      recs.push({ tipe: 'produk', id: p.id_product, nama: p.nama_produk, harga: Number(p.harga) });
    }
    if (!baris.length) return jawab('Belum ada data harga di katalog saat ini.');
    const label = cariMahal ? 'tertinggi/premium' : 'paling terjangkau';
    return jawab(`Pilihan dengan harga ${label} saat ini:\n${baris.join('\n')}`, adaRisiko ? [] : recs);
  }

  if (TANYA_ONGKIR.test(teks)) {
    const baris = C.SHIPPING.map((z) => `- ${z.nama}: ${rp(z.tarif)}`);
    return jawab(`Tarif ongkir tetap per wilayah:\n${baris.join('\n')}\nAmbil di klinik: Gratis (Rp 0).`);
  }

  if (TANYA_POIN.test(teks)) {
    return jawab(`Setiap belanja lunas ${rp(C.POIN.belanjaPerPoin)} mendapat 1 poin member (1 poin = potongan ${rp(C.POIN.nilai)}).`);
  }

  if (TANYA_DOKTER.test(teks)) {
    if (!cat.doctors.length) return jawab('Data dokter belum tersedia. Silakan cek halaman Tentang Kami.');
    const baris = cat.doctors.map((d) => `- ${d.nama_lengkap}${d.spesialisasi ? ` (${d.spesialisasi})` : ''}`);
    return jawab(`Tim dokter kami:\n${baris.join('\n')}\nJadwal kosong tiap dokter bisa dilihat di halaman Booking.`);
  }

  if (TANYA_ALAMAT.test(teks)) {
    return jawab(`Anda bisa cek alamat lengkap, jam buka, dan tombol WhatsApp langsung di halaman Tentang Kami atau bagian bawah website.`, [], { wa: true });
  }

  if (TANYA_LIST_TR.test(teks) && !adaKeluhan) {
    if (!cat.treatments.length) return jawab('Daftar treatment belum tersedia.');
    const baris = cat.treatments.slice(0, 6).map((t) => `- ${t.nama_treatment}: ${rp(t.harga)}`);
    const recs = cat.treatments.slice(0, 3).map((t) => ({ tipe: 'treatment', id: t.id_treatment, nama: t.nama_treatment, harga: Number(t.harga) }));
    return jawab(`Pilihan treatment kami:\n${baris.join('\n')}${cat.treatments.length > 6 ? '\nLihat selengkapnya di menu Treatment.' : ''}`, recs);
  }

  if ((TANYA_LIST_PR.test(teks) || TANYA_STOK.test(teks)) && !adaKeluhan) {
    if (!cat.products.length) return jawab('Daftar produk skincare belum tersedia.');
    const baris = cat.products.slice(0, 6).map((p) => `- ${p.nama_produk}: ${rp(p.harga)} (${p.stok > 0 ? `stok ${p.stok}` : 'habis'})`);
    const recs = cat.products.filter((p) => p.stok > 0).slice(0, 3).map((p) => ({ tipe: 'produk', id: p.id_product, nama: p.nama_produk, harga: Number(p.harga) }));
    return jawab(`Skincare & stok saat ini:\n${baris.join('\n')}${cat.products.length > 6 ? '\nLihat selengkapnya di menu Skincare.' : ''}`, recs);
  }

  // Cocokkan dengan tabel FAQ di database (otomatis ikut berubah saat admin edit FAQ)
  if (!adaKeluhan) {
    const matchFaq = cariFaq(cat.faqs, teks);
    if (matchFaq) return jawab(matchFaq.jawaban);
  }

  const harga = TANYA_HARGA.test(teks);
  const jadwal = TANYA_JADWAL.test(teks);
  if (!harga && !jadwal) return null;
  if (harga && adaKeluhan && !jadwal) return null;

  const info = jadwal
    ? 'Jadwal praktik dokter (Senin–Sabtu, 09.00–17.00 WIB) bisa langsung dilihat dan dipilih di halaman Booking.'
    : 'Harga lengkap semua treatment dan skincare tampil di menu Treatment & Skincare.';
  return jawab(info);
}

function cocokkan(items, teks, kata) {
  return items
    .map((item) => {
      const isi = teks(item).toLowerCase();
      return { item, skor: kata.filter((k) => isi.includes(k)).length };
    })
    .filter((x) => x.skor > 0)
    .sort((a, b) => b.skor - a.skor)
    .map((x) => x.item);
}

async function ask(messages) {
  const msgs = cleanMessages(messages);
  const user = msgs.filter((m) => m.role === 'user').map((m) => m.content.toLowerCase());
  const semua = user.join('. ');
  const adaRisiko = RISIKO.test(semua.replace(SANGKALAN, ''));

  const singkat = await obrolan(user[user.length - 1], adaRisiko);
  if (singkat) return singkat;

  if (BAHAYA.test(semua)) {
    return jawab('Keluhan ini perlu diperiksa langsung. Segera temui dokter, atau pergi ke IGD jika ada sesak, demam, atau reaksi berat. Jangan hanya mengandalkan skincare.');
  }
  if (adaRisiko) return jawab(KE_DOKTER, [], { wa: true });

  // keluhan dari pesan paling baru yang menyebutkannya
  const pesan = [...user].reverse().find((t) => KELUHAN.some((k) => k.tanya.test(t)));
  if (!pesan) {
    return jawab(
      `Maaf, pertanyaan itu belum ada di info otomatis kami.\nSaya bisa bantu:\n- Keluhan kulit (jerawat, flek, kusam, kering, penuaan)\n- Daftar harga, stok skincare, & promo aktif\n- Jam buka, dokter, ongkir, & cara booking`,
      [],
      { wa: true },
    );
  }
  const keluhan = KELUHAN.filter((k) => k.tanya.test(pesan));

  // pastikan pertanyaan keamanan sudah dijawab "tidak"
  let i = msgs.length - 1;
  while (i >= 0 && !(msgs[i].role === 'assistant' && msgs[i].content.startsWith(TANDA_TANYA_AMAN))) i--;
  if (i < 0) return jawab(TANYA_AMAN);
  const balasan = (msgs.slice(i + 1).find((m) => m.role === 'user')?.content || '').toLowerCase();
  if (/^(ya|iya|iy|y|ada|betul|benar)\b/.test(balasan)) return jawab(KE_DOKTER, [], { wa: true });
  if (!/^(tidak|tdk|nggak|enggak|engga|gak|ga|belum|bukan|no|aman)\b/.test(balasan)) return jawab(TANYA_AMAN);

  const cat = await loadCatalog();
  const kata = keluhan.flatMap((k) => k.cari);
  const rekomendasi = [
    ...cocokkan(cat.treatments, (t) => `${t.nama_treatment} ${t.kategori} ${t.deskripsi} ${t.manfaat}`, kata)
      .slice(0, 2)
      .map((t) => ({ tipe: 'treatment', id: t.id_treatment, nama: t.nama_treatment, harga: Number(t.harga) })),
    ...cocokkan(cat.products.filter((p) => p.stok > 0), (p) => `${p.nama_produk} ${p.kategori} ${p.deskripsi} ${p.komposisi}`, kata)
      .slice(0, 2)
      .map((p) => ({ tipe: 'produk', id: p.id_product, nama: p.nama_produk, harga: Number(p.harga) })),
  ];

  if (!rekomendasi.length) {
    return jawab(`Belum ada pilihan yang pas di katalog ${C.chat.clinicName}. Silakan konsultasi dengan dokter lewat Booking Online.`);
  }
  const daftar = rekomendasi.map((r) => `- ${r.nama} (Rp${r.harga.toLocaleString('id-ID')})`).join('\n');
  return jawab(`Untuk ${keluhan.map((k) => k.nama).join(' dan ')}, ini pilihan yang bisa Anda lihat:\n${daftar}\nIni bukan diagnosis. Untuk kepastian, konsultasikan dengan dokter klinik.`, rekomendasi);
}

module.exports = { enabled, ask };