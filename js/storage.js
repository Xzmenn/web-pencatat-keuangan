// Lapisan penyimpanan berbasis localStorage.
// Butuh generateId() dari js/utils.js, jadi utils.js harus dimuat lebih dulu.

// Prefix mencegah bentrok dengan data aplikasi lain di origin yang sama.
const STORAGE_PREFIX = 'catatan-keuangan:';

const KUNCI = {
  transactions: STORAGE_PREFIX + 'transactions',
  categories: STORAGE_PREFIX + 'categories',
  budgets: STORAGE_PREFIX + 'budgets',
  user: STORAGE_PREFIX + 'user',
  theme: STORAGE_PREFIX + 'theme',
};

// Kategori bawaan saat aplikasi pertama kali dibuka.
// Id lama (cat-makan, cat-gaji, ...) dipertahankan supaya transaksi yang
// sudah tersimpan tidak kehilangan kategorinya.
const KATEGORI_BAWAAN = [
  // Pemasukan
  { id: 'cat-gaji', name: 'Gaji', type: 'income', icon: 'briefcase', color: '#10b981' },
  { id: 'cat-bonus', name: 'Bonus', type: 'income', icon: 'gift', color: '#14b8a6' },
  { id: 'cat-investasi', name: 'Investasi', type: 'income', icon: 'trending-up', color: '#6366f1' },
  { id: 'cat-freelance', name: 'Freelance', type: 'income', icon: 'laptop', color: '#0ea5e9' },
  { id: 'cat-lainnya-income', name: 'Lainnya', type: 'income', icon: 'ellipsis', color: '#78716c' },
  // Pengeluaran
  { id: 'cat-makan', name: 'Makan', type: 'expense', icon: 'utensils', color: '#f59e0b' },
  { id: 'cat-transport', name: 'Transportasi', type: 'expense', icon: 'car', color: '#0ea5e9' },
  { id: 'cat-belanja', name: 'Belanja', type: 'expense', icon: 'shopping-bag', color: '#8b5cf6' },
  { id: 'cat-tagihan', name: 'Tagihan', type: 'expense', icon: 'receipt', color: '#ef4444' },
  { id: 'cat-hiburan', name: 'Hiburan', type: 'expense', icon: 'gamepad-2', color: '#ec4899' },
  { id: 'cat-kesehatan', name: 'Kesehatan', type: 'expense', icon: 'heart-pulse', color: '#10b981' },
  { id: 'cat-pendidikan', name: 'Pendidikan', type: 'expense', icon: 'graduation-cap', color: '#06b6d4' },
  { id: 'cat-lainnya-expense', name: 'Lainnya', type: 'expense', icon: 'ellipsis', color: '#78716c' },
];

// Metode pembayaran yang dikenal. Nilai asing jatuh ke 'cash'.
const METODE_BAYAR = ['cash', 'transfer', 'ewallet', 'credit', 'other'];

// Preferensi yang didukung.
const MATA_UANG = ['IDR', 'USD', 'EUR', 'SGD'];
const FORMAT_ANGKA = ['dot', 'comma']; // dot = 1.000.000, comma = 1,000,000

// Nama kategori cadangan untuk memindahkan transaksi sebelum kategori dihapus.
const NAMA_KATEGORI_CADANGAN = 'lainnya';

// Nilai awal untuk setiap kunci localStorage.
// Bentuk data:
//   transactions: { id, type: 'income'|'expense', amount, categoryId, date, note, paymentMethod, createdAt }
//   categories:   { id, name, type: 'income'|'expense', icon, color }
//   budgets:      { id, categoryId, amount, month: 1-12, year: 2026, createdAt }
//   user:         { name, currency, numberFormat, photo }  photo = data URL atau ''
//   theme:        'light' | 'dark' (disimpan sebagai string mentah, bukan JSON)
const DATA_AWAL = {
  transactions: [],
  categories: KATEGORI_BAWAAN,
  budgets: [],
  user: { name: 'Pengguna', currency: 'IDR', numberFormat: 'dot', photo: '' },
};

/* ------------------------------------------------------------------ */
/* Baca / tulis mentah                                                 */
/* ------------------------------------------------------------------ */

// Baca satu kunci. Hasil null berarti belum ada atau isinya rusak.
function baca(kunci, key) {
  try {
    const mentah = localStorage.getItem(kunci);
    return mentah === null ? null : JSON.parse(mentah);
  } catch (err) {
    console.warn('Data localStorage rusak, dianggap kosong:', key, err);
    return null;
  }
}

function tulis(kunci, nilai, key) {
  try {
    localStorage.setItem(kunci, JSON.stringify(nilai));
  } catch (err) {
    throw new Error('Gagal menyimpan data. Penyimpanan browser penuh atau diblokir.');
  }
}

/**
 * Pastikan semua kunci ada di localStorage.
 * Kunci yang belum ada diisi nilai awal; data yang sudah ada tidak disentuh.
 */
function initStorage() {
  Object.entries(DATA_AWAL).forEach(([key, awal]) => {
    if (baca(KUNCI[key], key) === null) tulis(KUNCI[key], awal, key);
  });
  migrasiKategori();
  migrasiUser();
}

/**
 * Data kategori dari versi sebelumnya belum punya icon dan belum lengkap.
 * Lengkapi tanpa mengubah id yang sudah ada supaya transaksi lama tetap nyambung.
 * Array kosong dibiarkan apa adanya: pengguna mungkin sengaja menghapus semuanya.
 */
function migrasiKategori() {
  const tersimpan = baca(KUNCI.categories, 'categories');
  if (!Array.isArray(tersimpan) || tersimpan.length === 0) return;

  let berubah = false;
  const ids = new Set(tersimpan.map((k) => k.id));

  const hasil = tersimpan.map((k) => {
    if (k.icon) return k;
    berubah = true;
    const bawaan = KATEGORI_BAWAAN.find((b) => b.id === k.id);
    return { ...k, icon: bawaan ? bawaan.icon : 'tag' };
  });

  KATEGORI_BAWAAN.forEach((b) => {
    if (ids.has(b.id)) return;
    hasil.push({ ...b });
    berubah = true;
  });

  if (berubah) tulis(KUNCI.categories, hasil, 'categories');
}

/* ------------------------------------------------------------------ */
/* Tema                                                                */
/* ------------------------------------------------------------------ */

const TEMA = ['light', 'dark'];

// Tema pilihan pengguna; null berarti belum pernah memilih.
function getTheme() {
  try {
    const tema = localStorage.getItem(KUNCI.theme);
    return TEMA.includes(tema) ? tema : null;
  } catch (err) {
    console.warn('Tema tidak bisa dibaca:', err);
    return null;
  }
}

function setTheme(tema) {
  if (!TEMA.includes(tema)) throw new Error('Tema harus "light" atau "dark".');
  try {
    localStorage.setItem(KUNCI.theme, tema);
  } catch (err) {
    throw new Error('Gagal menyimpan tema. Penyimpanan browser penuh atau diblokir.');
  }
}

/* ------------------------------------------------------------------ */
/* Profil & preferensi                                                 */
/* ------------------------------------------------------------------ */

// Foto profil: data URL gambar, dibatasi ~1,5 MB teks.
function fotoValid(foto) {
  return typeof foto === 'string'
    && /^data:image\/(png|jpeg|webp);base64,/.test(foto)
    && foto.length <= 1_500_000;
}

// Lengkapi field yang belum ada dan buang nilai yang tidak dikenal.
function rapikanUser(data) {
  const dasar = DATA_AWAL.user;
  const u = data && typeof data === 'object' ? data : {};
  return {
    name: typeof u.name === 'string' && u.name.trim() ? u.name.trim().slice(0, 60) : dasar.name,
    currency: MATA_UANG.includes(u.currency) ? u.currency : dasar.currency,
    numberFormat: FORMAT_ANGKA.includes(u.numberFormat) ? u.numberFormat : dasar.numberFormat,
    photo: fotoValid(u.photo) ? u.photo : '',
  };
}

// Data user versi lama belum punya numberFormat dan photo.
function migrasiUser() {
  const tersimpan = baca(KUNCI.user, 'user');
  const rapi = rapikanUser(tersimpan);
  if (JSON.stringify(rapi) !== JSON.stringify(tersimpan)) tulis(KUNCI.user, rapi, 'user');
}

function getUser() {
  return rapikanUser(baca(KUNCI.user, 'user'));
}

// Ubah sebagian profil/preferensi. Field asing diabaikan.
function updateUser(perubahan) {
  if (perubahan.name !== undefined && !String(perubahan.name).trim()) {
    throw new Error('Nama tidak boleh kosong.');
  }
  if (perubahan.photo !== undefined && perubahan.photo !== '' && !fotoValid(perubahan.photo)) {
    throw new Error('Foto profil tidak valid. Gunakan gambar JPG/PNG/WEBP di bawah 1 MB.');
  }
  const baru = rapikanUser({ ...getUser(), ...perubahan });
  tulis(KUNCI.user, baru, 'user');
  return baru;
}

// Dipakai utils.js untuk simbol mata uang dan pemisah ribuan.
function getFormatPrefs() {
  const u = getUser();
  return { currency: u.currency, numberFormat: u.numberFormat };
}

/* ------------------------------------------------------------------ */
/* Helper internal CRUD                                                */
/* ------------------------------------------------------------------ */

// Ambil daftar untuk kunci tertentu; selalu kembalikan array.
function ambilDaftar(key) {
  const data = baca(KUNCI[key], key);
  return Array.isArray(data) ? data : [];
}

// Tambah item baru: lengkapi id dan createdAt, lalu simpan.
function tambahItem(key, data) {
  const daftar = ambilDaftar(key);
  const item = { ...data, id: generateId(), createdAt: new Date().toISOString() };
  daftar.push(item);
  tulis(KUNCI[key], daftar, key);
  return item;
}

// Ubah item berdasarkan id; id dan createdAt tidak boleh ditimpa.
function ubahItem(key, id, perubahan) {
  const daftar = ambilDaftar(key);
  const index = daftar.findIndex((item) => item.id === id);
  if (index === -1) throw new Error(`Data dengan id "${id}" tidak ditemukan.`);

  const { id: _id, createdAt: _createdAt, ...bersih } = perubahan;
  daftar[index] = { ...daftar[index], ...bersih };
  tulis(KUNCI[key], daftar, key);
  return daftar[index];
}

// Hapus item berdasarkan id; lempar error kalau id tidak ada.
function hapusItem(key, id) {
  const daftar = ambilDaftar(key);
  if (!daftar.some((item) => item.id === id)) {
    throw new Error(`Data dengan id "${id}" tidak ditemukan.`);
  }
  tulis(KUNCI[key], daftar.filter((item) => item.id !== id), key);
}

/* ------------------------------------------------------------------ */
/* Validasi                                                            */
/* ------------------------------------------------------------------ */

function normalisasiMetode(nilai) {
  return METODE_BAYAR.includes(nilai) ? nilai : 'cash';
}

function validasiTransaksi(data) {
  if (!['income', 'expense'].includes(data.type)) {
    throw new Error('Jenis transaksi harus "income" atau "expense".');
  }
  if (!Number.isFinite(data.amount) || data.amount <= 0) {
    throw new Error('Jumlah transaksi harus angka lebih dari 0.');
  }
  if (!data.date || Number.isNaN(new Date(data.date).getTime())) {
    throw new Error('Tanggal transaksi tidak valid.');
  }
}

function validasiKategori(data) {
  if (typeof data.name !== 'string' || !data.name.trim()) {
    throw new Error('Nama kategori wajib diisi.');
  }
  if (!['income', 'expense'].includes(data.type)) {
    throw new Error('Jenis kategori harus "income" atau "expense".');
  }
}

// Icon dan warna yang tidak dikenal diganti nilai netral.
function rapikanKategori(data) {
  return {
    name: data.name.trim(),
    type: data.type,
    icon: /^[a-z0-9-]+$/.test(data.icon || '') ? data.icon : 'tag',
    color: /^#[0-9a-f]{6}$/i.test(data.color || '') ? data.color : '#78716c',
  };
}

/* ------------------------------------------------------------------ */
/* CRUD transaksi                                                      */
/* ------------------------------------------------------------------ */

// Semua transaksi, urut sesuai waktu dibuat.
function getTransactions() {
  return ambilDaftar('transactions');
}

// Tambah transaksi baru dan kembalikan record lengkapnya.
function addTransaction(data) {
  validasiTransaksi(data);
  return tambahItem('transactions', {
    type: data.type,
    amount: data.amount,
    categoryId: data.categoryId ?? null,
    date: data.date,
    note: typeof data.note === 'string' ? data.note.trim() : '',
    paymentMethod: normalisasiMetode(data.paymentMethod),
  });
}

// Ubah sebagian field transaksi; field yang tidak disebut tetap.
function updateTransaction(id, perubahan) {
  const lama = getTransactions().find((item) => item.id === id);
  if (!lama) throw new Error(`Transaksi dengan id "${id}" tidak ditemukan.`);

  const baru = { ...lama, ...perubahan };
  baru.paymentMethod = normalisasiMetode(baru.paymentMethod);
  validasiTransaksi(baru);
  return ubahItem('transactions', id, baru);
}

function deleteTransaction(id) {
  hapusItem('transactions', id);
}

/* ------------------------------------------------------------------ */
/* CRUD kategori                                                       */
/* ------------------------------------------------------------------ */

function getCategories() {
  return ambilDaftar('categories');
}

// Kategori cadangan ("Lainnya") untuk tipe tertentu; null kalau tidak ada.
function kategoriLainnya(type) {
  return getCategories().find(
    (k) => k.type === type && k.name.trim().toLowerCase() === NAMA_KATEGORI_CADANGAN
  ) || null;
}

function addCategory(data) {
  validasiKategori(data);
  return tambahItem('categories', rapikanKategori(data));
}

function updateCategory(id, perubahan) {
  const lama = getCategories().find((item) => item.id === id);
  if (!lama) throw new Error(`Kategori dengan id "${id}" tidak ditemukan.`);

  const baru = { ...lama, ...perubahan };
  validasiKategori(baru);
  return ubahItem('categories', id, rapikanKategori(baru));
}

/**
 * Hapus kategori. Kalau masih dipakai transaksi, transaksi dipindahkan dulu
 * ke kategori "Lainnya" bertipe sama. Tidak bisa kalau tidak ada cadangannya.
 * Anggaran milik kategori ini ikut dihapus: memindahkannya ke "Lainnya" bisa
 * bentrok dengan anggaran yang sudah ada di bulan yang sama.
 */
function deleteCategory(id) {
  const kategori = getCategories();
  const target = kategori.find((k) => k.id === id);
  if (!target) throw new Error(`Kategori dengan id "${id}" tidak ditemukan.`);

  const transaksi = getTransactions();
  const terkait = transaksi.filter((t) => t.categoryId === id);

  if (terkait.length) {
    const cadangan = kategori.find(
      (k) => k.id !== id
        && k.type === target.type
        && k.name.trim().toLowerCase() === NAMA_KATEGORI_CADANGAN
    );
    if (!cadangan) {
      throw new Error(`Kategori "${target.name}" masih dipakai ${terkait.length} transaksi dan tidak ada kategori "Lainnya" untuk memindahkannya.`);
    }
    terkait.forEach((t) => { t.categoryId = cadangan.id; });
    tulis(KUNCI.transactions, transaksi, 'transactions');
  }

  const semuaAnggaran = ambilDaftar('budgets');
  const sisaAnggaran = semuaAnggaran.filter((b) => b.categoryId !== id);
  if (sisaAnggaran.length !== semuaAnggaran.length) {
    tulis(KUNCI.budgets, sisaAnggaran, 'budgets');
  }

  hapusItem('categories', id);
}

/* ------------------------------------------------------------------ */
/* CRUD anggaran                                                       */
/* ------------------------------------------------------------------ */

// Semua anggaran. Satu kategori hanya punya satu anggaran per bulan/tahun.
function getBudgets() {
  return ambilDaftar('budgets');
}

function validasiAnggaran(data) {
  const kategori = getCategories().find((k) => k.id === data.categoryId);
  if (!kategori) throw new Error('Kategori anggaran tidak ditemukan.');
  if (kategori.type !== 'expense') {
    throw new Error('Anggaran hanya bisa dibuat untuk kategori pengeluaran.');
  }
  if (!Number.isFinite(data.amount) || data.amount <= 0) {
    throw new Error('Nominal anggaran harus angka lebih dari 0.');
  }
  if (!Number.isInteger(data.month) || data.month < 1 || data.month > 12) {
    throw new Error('Bulan anggaran tidak valid.');
  }
  if (!Number.isInteger(data.year) || data.year < 2000 || data.year > 2100) {
    throw new Error('Tahun anggaran tidak valid.');
  }
}

// Tolak anggaran kedua untuk kategori, bulan, dan tahun yang sama.
function pastikanBelumAdaAnggaran(data, idDikecualikan) {
  const bentrok = getBudgets().find((b) => b.id !== idDikecualikan
    && b.categoryId === data.categoryId
    && b.month === data.month
    && b.year === data.year);
  if (bentrok) {
    throw new Error('Kategori ini sudah punya anggaran di bulan tersebut. Edit anggaran yang ada.');
  }
}

function addBudget(data) {
  validasiAnggaran(data);
  pastikanBelumAdaAnggaran(data);
  return tambahItem('budgets', {
    categoryId: data.categoryId,
    amount: data.amount,
    month: data.month,
    year: data.year,
  });
}

function updateBudget(id, perubahan) {
  const lama = getBudgets().find((b) => b.id === id);
  if (!lama) throw new Error(`Anggaran dengan id "${id}" tidak ditemukan.`);

  const baru = { ...lama, ...perubahan };
  validasiAnggaran(baru);
  pastikanBelumAdaAnggaran(baru, id);
  return ubahItem('budgets', id, {
    categoryId: baru.categoryId,
    amount: baru.amount,
    month: baru.month,
    year: baru.year,
  });
}

function deleteBudget(id) {
  hapusItem('budgets', id);
}

/* ------------------------------------------------------------------ */
/* Backup: export, import, reset                                       */
/* ------------------------------------------------------------------ */

// Seluruh isi localStorage aplikasi untuk file backup JSON.
function exportData() {
  return {
    app: 'catatan-keuangan',
    version: 1,
    exportedAt: new Date().toISOString(),
    transactions: getTransactions(),
    categories: getCategories(),
    budgets: getBudgets(),
    user: getUser(),
    theme: getTheme(),
  };
}

/**
 * Ganti seluruh data dengan isi file backup.
 * Semua bagian divalidasi dulu; kalau ada yang rusak tidak ada data yang diubah.
 * Anggaran untuk kategori yang tidak ada di file dibuang karena tak bisa ditampilkan.
 */
function importData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('File bukan data backup aplikasi ini.');
  }
  const { transactions: trx, categories: kat, budgets: ang } = data;
  if (!Array.isArray(trx) || !Array.isArray(kat) || !Array.isArray(ang)) {
    throw new Error('Struktur file tidak dikenali. Gunakan file hasil Export Data.');
  }
  if (kat.length === 0) throw new Error('File tidak berisi kategori.');

  const categories = kat.map((k, i) => {
    try {
      validasiKategori(k);
    } catch (err) {
      throw new Error(`Kategori ke-${i + 1} tidak valid: ${err.message}`);
    }
    return {
      ...rapikanKategori(k),
      id: typeof k.id === 'string' && k.id ? k.id : generateId(),
    };
  });
  const idsKategori = new Set(categories.map((k) => k.id));

  const transactions = trx.map((t, i) => {
    try {
      validasiTransaksi(t);
    } catch (err) {
      throw new Error(`Transaksi ke-${i + 1} tidak valid: ${err.message}`);
    }
    return {
      id: typeof t.id === 'string' && t.id ? t.id : generateId(),
      type: t.type,
      amount: t.amount,
      categoryId: idsKategori.has(t.categoryId) ? t.categoryId : null,
      date: String(t.date),
      note: typeof t.note === 'string' ? t.note.trim() : '',
      paymentMethod: normalisasiMetode(t.paymentMethod),
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
    };
  });

  const budgets = [];
  ang.forEach((b, i) => {
    const valid = b && typeof b === 'object'
      && typeof b.categoryId === 'string'
      && Number.isFinite(b.amount) && b.amount > 0
      && Number.isInteger(b.month) && b.month >= 1 && b.month <= 12
      && Number.isInteger(b.year) && b.year >= 2000 && b.year <= 2100;
    if (!valid) throw new Error(`Anggaran ke-${i + 1} tidak valid.`);
    if (!idsKategori.has(b.categoryId)) return;
    budgets.push({
      id: typeof b.id === 'string' && b.id ? b.id : generateId(),
      categoryId: b.categoryId,
      amount: b.amount,
      month: b.month,
      year: b.year,
      createdAt: typeof b.createdAt === 'string' ? b.createdAt : new Date().toISOString(),
    });
  });

  const user = rapikanUser(data.user);

  // Semua lolos validasi: baru tulis.
  tulis(KUNCI.categories, categories, 'categories');
  tulis(KUNCI.transactions, transactions, 'transactions');
  tulis(KUNCI.budgets, budgets, 'budgets');
  tulis(KUNCI.user, user, 'user');
  if (TEMA.includes(data.theme)) setTheme(data.theme);
}

/**
 * Kembalikan data ke kondisi awal: transaksi, anggaran, kategori default,
 * dan profil. Pilihan tema tidak diubah supaya tampilan tidak berkedip.
 */
function resetData() {
  tulis(KUNCI.transactions, [], 'transactions');
  tulis(KUNCI.categories, KATEGORI_BAWAAN.map((k) => ({ ...k })), 'categories');
  tulis(KUNCI.budgets, [], 'budgets');
  tulis(KUNCI.user, { ...DATA_AWAL.user }, 'user');
}