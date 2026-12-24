// Helper umum: format angka, format tanggal, dan ID unik.
// Dimuat sebagai script biasa, jadi semua fungsi tersedia secara global.

// Simbol tiap mata uang yang didukung. Nominal tidak dikonversi, hanya simbolnya.
const SIMBOL_MATA_UANG = { IDR: 'Rp', USD: '$', EUR: '€', SGD: 'S$' };

// Preferensi format dibaca dari storage.js (getFormatPrefs).
// Fallback dipakai kalau utils.js dimuat sendirian.
function preferensiFormat() {
  return typeof getFormatPrefs === 'function'
    ? getFormatPrefs()
    : { currency: 'IDR', numberFormat: 'dot' };
}

// id-ID = 1.000.000, en-US = 1,000,000.
function localeAngka() {
  return preferensiFormat().numberFormat === 'comma' ? 'en-US' : 'id-ID';
}

// Formatter Intl mahal dibuat, jadi disimpan per kombinasi pengaturan.
const cacheFormatter = new Map();

function formatterAngka() {
  const locale = localeAngka();
  if (!cacheFormatter.has(locale)) {
    cacheFormatter.set(locale, new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }));
  }
  return cacheFormatter.get(locale);
}

function formatterRingkas() {
  const locale = localeAngka();
  const kunci = 'ringkas:' + locale;
  if (!cacheFormatter.has(kunci)) {
    cacheFormatter.set(kunci, new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }));
  }
  return cacheFormatter.get(kunci);
}

function simbolMataUang() {
  return SIMBOL_MATA_UANG[preferensiFormat().currency] || SIMBOL_MATA_UANG.IDR;
}

const FORMATTER_TANGGAL = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const FORMATTER_TANGGAL_SINGKAT = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/**
 * Ubah input jadi Date. String 'YYYY-MM-DD' dibaca sebagai tanggal lokal,
 * bukan UTC, supaya tidak bergeser sehari di zona waktu negatif.
 */
function keTanggal(date) {
  if (date instanceof Date) return date;
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date ?? ''));
  return cocok
    ? new Date(Number(cocok[1]), Number(cocok[2]) - 1, Number(cocok[3]))
    : new Date(date);
}

/**
 * Angka dengan simbol mata uang dan pemisah ribuan sesuai preferensi,
 * mis. 1500000 -> "Rp 1.500.000". Nilai yang bukan angka dianggap 0.
 */
function formatRupiah(angka) {
  const nilai = Number(angka);
  return `${simbolMataUang()} ${formatterAngka().format(Number.isFinite(nilai) ? nilai : 0)}`;
}

/**
 * Versi pendek untuk label sumbu grafik, mis. 1500000 -> "Rp 1,5 jt".
 */
function formatRupiahRingkas(angka) {
  const nilai = Number(angka);
  return `${simbolMataUang()} ${formatterRingkas().format(Number.isFinite(nilai) ? nilai : 0)}`;
}

/**
 * Angka dengan pemisah ribuan tanpa mata uang, mis. 1500000 -> "1.500.000".
 * Dipakai di input nominal.
 */
function formatAngka(angka) {
  const nilai = Number(angka);
  return formatterAngka().format(Number.isFinite(nilai) ? nilai : 0);
}

/**
 * Ubah Date atau string tanggal (ISO) menjadi tanggal terbaca,
 * mis. "24 Desember 2026". Tanggal tidak valid dikembalikan sebagai "-".
 */
function formatTanggal(date) {
  const tanggal = keTanggal(date);
  return Number.isNaN(tanggal.getTime()) ? '-' : FORMATTER_TANGGAL.format(tanggal);
}

/**
 * Versi pendek untuk baris daftar, mis. "24 Des 2026".
 */
function formatTanggalSingkat(date) {
  const tanggal = keTanggal(date);
  return Number.isNaN(tanggal.getTime()) ? '-' : FORMATTER_TANGGAL_SINGKAT.format(tanggal);
}

/**
 * Date atau string tanggal -> 'YYYY-MM-DD' lokal untuk input type="date".
 * Tanggal tidak valid dikembalikan sebagai string kosong.
 */
function keISOLokal(date) {
  const tanggal = keTanggal(date);
  if (Number.isNaN(tanggal.getTime())) return '';
  const bulan = String(tanggal.getMonth() + 1).padStart(2, '0');
  const hari = String(tanggal.getDate()).padStart(2, '0');
  return `${tanggal.getFullYear()}-${bulan}-${hari}`;
}

/**
 * ID unik untuk record.
 * crypto.randomUUID hanya tersedia di secure context (https/localhost),
 * jadi sediakan fallback untuk http biasa.
 */
function generateId() {
  if (globalThis.crypto && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}