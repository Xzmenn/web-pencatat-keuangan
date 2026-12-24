// Routing hash sederhana + render navigasi, tema, dan konten halaman.
// ROUTES adalah satu-satunya sumber menu untuk sidebar dan bottom nav.

const ROUTES = [
  { path: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard' },
  { path: 'transactions', label: 'Transaksi', icon: 'arrow-left-right' },
  { path: 'budgets', label: 'Anggaran', icon: 'target' },
  { path: 'reports', label: 'Laporan', icon: 'pie-chart' },
  { path: 'settings', label: 'Pengaturan', icon: 'settings' },
];

const navDesktop = document.getElementById('nav-desktop');
const navMobile = document.getElementById('nav-mobile');
const themeToggle = document.getElementById('theme-toggle');
const titleEl = document.getElementById('page-title');
const appEl = document.getElementById('app');

// Instance Chart.js yang sedang tampil, dihapus tiap render supaya tidak bocor.
let chartAktif = [];

Chart.defaults.font.family = "'Inter', ui-sans-serif, system-ui, sans-serif";

/* ------------------------------------------------------------------ */
/* Navigasi                                                            */
/* ------------------------------------------------------------------ */

// Buat satu link navigasi; tata letak sidebar vs bottom nav diatur di css/style.css.
function buatLinkNav(item, mode) {
  const link = document.createElement('a');
  link.href = `#/${item.path}`;
  link.dataset.route = item.path;
  link.className = 'nav-link';

  const ukuran = mode === 'desktop' ? 'w-4 h-4' : 'w-5 h-5';
  link.innerHTML = `<i data-lucide="${item.icon}" class="${ukuran}"></i><span>${item.label}</span>`;
  return link;
}

// Isi kedua container navigasi dari ROUTES.
function renderNav() {
  ROUTES.forEach((item) => {
    navDesktop.appendChild(buatLinkNav(item, 'desktop'));
    navMobile.appendChild(buatLinkNav(item, 'mobile'));
  });
}

// Ambil path dari hash: '#/transactions' -> 'transactions'.
function routeSekarang() {
  return location.hash.replace(/^#\/?/, '');
}

// Tandai link yang sesuai halaman aktif; gayanya ada di css/style.css.
function tandaiAktif(path) {
  document.querySelectorAll('.nav-link').forEach((link) => {
    const aktif = link.dataset.route === path;
    link.classList.toggle('is-active', aktif);
    if (aktif) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

/* ------------------------------------------------------------------ */
/* Tema                                                                */
/* ------------------------------------------------------------------ */

// Tema aktif dibaca dari class di <html>. Class itu sudah dipasang skrip inline
// di index.html (pilihan tersimpan atau preferensi sistem) sebelum paint.
function temaAktif() {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

// Terapkan tema ke seluruh aplikasi dan sesuaikan tombol toggle.
function terapkanTema(tema) {
  const gelap = tema === 'dark';
  document.documentElement.classList.toggle('dark', gelap);

  // Ikon menunjukkan aksi berikutnya: bulan saat terang, matahari saat gelap.
  themeToggle.innerHTML = `<i data-lucide="${gelap ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
  themeToggle.setAttribute('aria-label', gelap ? 'Aktifkan mode terang' : 'Aktifkan mode gelap');
}

themeToggle.addEventListener('click', () => {
  const berikut = temaAktif() === 'dark' ? 'light' : 'dark';
  terapkanTema(berikut);
  try {
    setTheme(berikut);
  } catch (err) {
    // Tema tetap berlaku untuk sesi ini walau gagal disimpan.
    console.warn(err.message);
  }
  // Grafik mengambil warna dari variabel CSS, jadi perlu digambar ulang.
  render();
});

/* ------------------------------------------------------------------ */
/* Helper bersama                                                      */
/* ------------------------------------------------------------------ */

const FORMAT_BULAN = new Intl.DateTimeFormat('id-ID', { month: 'short' });
const FORMAT_BULAN_PANJANG = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' });
const NAMA_BULAN = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(new Date(2020, i, 1))
);
const BULAN_SINGKAT = Array.from({ length: 12 }, (_, i) =>
  FORMAT_BULAN.format(new Date(2020, i, 1))
);

const LABEL_TIPE = { income: 'Pemasukan', expense: 'Pengeluaran' };
const LABEL_METODE = {
  cash: 'Cash',
  transfer: 'Transfer',
  ewallet: 'E-Wallet',
  credit: 'Kartu Kredit',
  other: 'Lainnya',
};

// Preset ikon (nama Lucide) dan warna untuk kategori.
const IKON_KATEGORI = [
  'utensils', 'car', 'shopping-bag', 'receipt', 'gamepad-2', 'heart-pulse',
  'graduation-cap', 'briefcase', 'gift', 'trending-up', 'laptop', 'home',
  'plane', 'shirt', 'coffee', 'pill', 'phone', 'tag', 'ellipsis', 'wallet',
  'piggy-bank', 'music', 'film', 'dumbbell',
];

const WARNA_KATEGORI = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#10b981',
  '#14b8a6', '#06b6d4', '#0ea5e9', '#6366f1', '#8b5cf6', '#ec4899', '#78716c',
];

// Escape teks dari localStorage sebelum masuk innerHTML.
function esc(teks) {
  const peta = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(teks ?? '').replace(/[&<>"']/g, (c) => peta[c]);
}

// <option> dengan status terpilih.
function opsi(nilai, label, terpilih) {
  return `<option value="${esc(nilai)}"${nilai === terpilih ? ' selected' : ''}>${esc(label)}</option>`;
}

// Kunci bulan 'YYYY-MM' dari Date atau string tanggal.
function kunciBulan(tanggal) {
  if (typeof tanggal === 'string' && /^\d{4}-\d{2}/.test(tanggal)) return tanggal.slice(0, 7);
  const t = tanggal instanceof Date ? tanggal : new Date(tanggal);
  if (Number.isNaN(t.getTime())) return '';
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
}

// '2026-12' -> "Des"
function labelBulan(kunci) {
  const [tahun, bulan] = kunci.split('-').map(Number);
  return FORMAT_BULAN.format(new Date(tahun, bulan - 1, 1));
}

// N kunci bulan terakhir, urut lama ke baru, termasuk bulan berjalan.
function bulanTerakhir(jumlah) {
  const kini = new Date();
  const hasil = [];
  for (let i = jumlah - 1; i >= 0; i--) {
    hasil.push(kunciBulan(new Date(kini.getFullYear(), kini.getMonth() - i, 1)));
  }
  return hasil;
}

// Warna kategori dari data; fallback netral kalau kosong atau bukan hex 6 digit.
function warnaKategori(warna) {
  return /^#[0-9a-f]{6}$/i.test(warna || '') ? warna : '#78716c';
}

// Nama ikon kategori; fallback 'tag' kalau kosong atau tidak wajar.
function ikonKategori(k) {
  return k && /^[a-z0-9-]+$/.test(k.icon || '') ? k.icon : 'tag';
}

// Chip ikon kategori berwarna, dipakai di semua daftar transaksi dan kategori.
function chipKategori(k) {
  const warna = warnaKategori(k && k.color);
  return `<span class="grid shrink-0 place-items-center w-9 h-9 rounded-full" style="background-color:${warna}22;color:${warna}">
    <i data-lucide="${esc(ikonKategori(k))}" class="w-4 h-4"></i>
  </span>`;
}

// Warna chart dibaca dari token CSS supaya ikut tema aktif.
function warnaTema() {
  const gaya = getComputedStyle(document.documentElement);
  const ambil = (nama) => gaya.getPropertyValue(nama).trim();
  return {
    text: ambil('--text-muted'),
    border: ambil('--border'),
    surface: ambil('--surface'),
    income: ambil('--income'),
    expense: ambil('--expense'),
  };
}

function hapusGrafik() {
  chartAktif.forEach((chart) => chart.destroy());
  chartAktif = [];
}

// Grafik donat pengeluaran per kategori; legend memuat nama dan nominal.
function grafikPie(id, dataPie, warna) {
  return new Chart(document.getElementById(id), {
    type: 'doughnut',
    data: {
      labels: dataPie.map((d) => d.nama),
      datasets: [{
        data: dataPie.map((d) => d.jumlah),
        backgroundColor: dataPie.map((d) => d.warna),
        borderColor: warna.surface,
        borderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '60%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: warna.text,
            usePointStyle: true,
            boxWidth: 8,
            boxHeight: 8,
            padding: 12,
            // Legend menampilkan nama kategori sekaligus nominalnya.
            generateLabels(chart) {
              const { labels, datasets } = chart.data;
              const data = datasets[0].data;
              return labels.map((label, i) => ({
                text: `${label} · ${formatRupiah(data[i])}`,
                fillStyle: datasets[0].backgroundColor[i],
                strokeStyle: datasets[0].backgroundColor[i],
                pointStyle: 'circle',
                hidden: !chart.getDataVisibility(i),
                index: i,
              }));
            },
          },
        },
        tooltip: {
          callbacks: { label: (ctx) => ` ${ctx.label}: ${formatRupiah(ctx.parsed)}` },
        },
      },
    },
  });
}

function kartuRingkasan(label, nilai, ikon, kelasIkon) {
  return `
    <div class="card">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-sm text-[var(--text-muted)]">${label}</p>
          <p class="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">${formatRupiah(nilai)}</p>
        </div>
        <span class="grid shrink-0 place-items-center w-9 h-9 rounded-lg ${kelasIkon}">
          <i data-lucide="${ikon}" class="w-4 h-4"></i>
        </span>
      </div>
    </div>
  `;
}

// Keterangan baris transaksi: deskripsi, metode, dan opsional tanggal.
function keteranganTransaksi(t, denganTanggal) {
  const metode = LABEL_METODE[t.paymentMethod] || LABEL_METODE.cash;
  const bagian = [t.note, metode];
  if (denganTanggal) bagian.push(formatTanggalSingkat(t.date));
  return bagian.filter(Boolean).join(' · ');
}

// Satu baris transaksi: ikon kategori, nama, keterangan, nominal.
// Dipakai Dashboard (dengan tanggal) dan daftar Transaksi (tanggal sudah jadi header grup).
function barisTransaksi(t, kategori, denganTanggal = false) {
  const k = kategori.get(t.categoryId);
  const masuk = t.type === 'income';

  return `
    <li class="flex items-center gap-3 px-4 py-3">
      ${chipKategori(k)}
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium">${esc(k ? k.name : 'Tanpa kategori')}</p>
        <p class="truncate text-xs text-[var(--text-muted)]">${esc(keteranganTransaksi(t, denganTanggal))}</p>
      </div>
      <p class="shrink-0 text-sm font-medium tabular-nums ${masuk ? 'text-income' : 'text-expense'}">${masuk ? '+' : '-'}${formatRupiah(t.amount)}</p>
    </li>
  `;
}

/* ------------------------------------------------------------------ */
/* Halaman: Dashboard                                                  */
/* ------------------------------------------------------------------ */

function renderDashboard() {
  const transaksi = getTransactions();

  // Belum ada data sama sekali: tampilkan empty state saja.
  if (transaksi.length === 0) {
    appEl.innerHTML = `
      <section class="card page flex flex-col items-center px-6 py-12 text-center">
        <span class="grid place-items-center w-12 h-12 rounded-full bg-[var(--primary-soft)] text-[var(--primary-fg)]">
          <i data-lucide="receipt-text" class="w-6 h-6"></i>
        </span>
        <h2 class="mt-4 text-base font-medium">Belum ada transaksi</h2>
        <p class="mt-1 max-w-sm text-sm text-[var(--text-muted)]">Catat pemasukan dan pengeluaran pertama Anda supaya ringkasan dan grafik di halaman ini terisi.</p>
        <a href="#/transactions" class="btn btn-primary mt-5">
          <i data-lucide="plus" class="w-4 h-4"></i>Tambah Transaksi
        </a>
      </section>
    `;
    return;
  }

  const kategori = new Map(getCategories().map((k) => [k.id, k]));
  const bulanIni = kunciBulan(new Date());

  let totalMasuk = 0;
  let totalKeluar = 0;
  let masukBulanIni = 0;
  let keluarBulanIni = 0;
  const perKategori = new Map();

  transaksi.forEach((t) => {
    const jumlah = Number(t.amount) || 0;
    const masuk = t.type === 'income';

    if (masuk) totalMasuk += jumlah;
    else totalKeluar += jumlah;

    if (kunciBulan(t.date) !== bulanIni) return;

    if (masuk) {
      masukBulanIni += jumlah;
    } else {
      keluarBulanIni += jumlah;
      perKategori.set(t.categoryId, (perKategori.get(t.categoryId) || 0) + jumlah);
    }
  });

  // Data pie: pengeluaran bulan berjalan per kategori, terbesar dulu.
  const dataPie = [...perKategori.entries()]
    .map(([id, jumlah]) => {
      const k = kategori.get(id);
      return { nama: k ? k.name : 'Tanpa kategori', jumlah, warna: warnaKategori(k && k.color) };
    })
    .sort((a, b) => b.jumlah - a.jumlah);

  // Data line: 6 bulan terakhir.
  const bulanTren = bulanTerakhir(6);
  const masukTren = new Array(bulanTren.length).fill(0);
  const keluarTren = new Array(bulanTren.length).fill(0);

  transaksi.forEach((t) => {
    const i = bulanTren.indexOf(kunciBulan(t.date));
    if (i === -1) return;
    const jumlah = Number(t.amount) || 0;
    if (t.type === 'income') masukTren[i] += jumlah;
    else keluarTren[i] += jumlah;
  });

  // 5 transaksi terbaru: tanggal terbaru dulu, lalu waktu input.
  const terbaru = [...transaksi]
    .sort((a, b) => new Date(b.date) - new Date(a.date) || new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  appEl.innerHTML = `
    <div class="space-y-4">
      <div class="grid gap-4 md:grid-cols-3 page">
        ${kartuRingkasan('Total Saldo', totalMasuk - totalKeluar, 'wallet', 'bg-[var(--primary-soft)] text-[var(--primary-fg)]')}
        ${kartuRingkasan('Pemasukan Bulan Ini', masukBulanIni, 'arrow-down-left', 'bg-income/10 text-income')}
        ${kartuRingkasan('Pengeluaran Bulan Ini', keluarBulanIni, 'arrow-up-right', 'bg-expense/10 text-expense')}
      </div>

      <section class="card page">
        <h2 class="text-base font-medium">Pengeluaran per Kategori</h2>
        <p class="mt-0.5 text-xs text-[var(--text-muted)]">Bulan ini, ${FORMAT_BULAN_PANJANG.format(new Date())}</p>
        <div class="relative mt-4 h-64">
          ${dataPie.length
            ? '<canvas id="chart-pie"></canvas>'
            : '<p class="grid h-full place-items-center text-sm text-[var(--text-muted)]">Belum ada pengeluaran bulan ini.</p>'}
        </div>
      </section>

      <section class="card page">
        <h2 class="text-base font-medium">Tren 6 Bulan Terakhir</h2>
        <p class="mt-0.5 text-xs text-[var(--text-muted)]">Pemasukan dan pengeluaran per bulan</p>
        <div class="relative mt-4 h-64">
          <canvas id="chart-tren"></canvas>
        </div>
      </section>

      <section class="card page">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-base font-medium">Transaksi Terbaru</h2>
          <a href="#/transactions" class="btn btn-ghost">Lihat semua</a>
        </div>
        <ul class="mt-2 divide-y divide-[var(--border)]">
          ${terbaru.map((t) => barisTransaksi(t, kategori, true)).join('')}
        </ul>
      </section>
    </div>
  `;

  const warna = warnaTema();

  if (dataPie.length) chartAktif.push(grafikPie('chart-pie', dataPie, warna));

  chartAktif.push(new Chart(document.getElementById('chart-tren'), {
    type: 'line',
    data: {
      labels: bulanTren.map(labelBulan),
      datasets: [
        {
          label: 'Pemasukan',
          data: masukTren,
          borderColor: warna.income,
          backgroundColor: warna.income,
          borderWidth: 2,
          tension: 0.3,
          pointRadius: 3,
          pointHoverRadius: 5,
        },
        {
          label: 'Pengeluaran',
          data: keluarTren,
          borderColor: warna.expense,
          backgroundColor: warna.expense,
          borderWidth: 2,
          tension: 0.3,
          pointRadius: 3,
          pointHoverRadius: 5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: warna.text, usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 12 },
        },
        tooltip: {
          callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${formatRupiah(ctx.parsed.y)}` },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { color: warna.border },
          ticks: { color: warna.text },
        },
        y: {
          beginAtZero: true,
          grid: { color: warna.border },
          border: { display: false },
          ticks: { color: warna.text, callback: (nilai) => formatRupiahRingkas(nilai) },
        },
      },
    },
  }));
}

/* ------------------------------------------------------------------ */
/* Halaman: Transaksi                                                  */
/* ------------------------------------------------------------------ */

const FILTER_AWAL = { tipe: 'all', kategori: '', dari: '', sampai: '', cari: '' };
let filterTransaksi = { ...FILTER_AWAL };

// Daftar transaksi yang lolos filter aktif, urut tanggal terbaru lalu input terbaru.
function transaksiTersaring() {
  const cari = filterTransaksi.cari.trim().toLowerCase();
  const f = filterTransaksi;

  return getTransactions()
    .filter((t) => {
      const tanggal = String(t.date).slice(0, 10);
      if (f.tipe !== 'all' && t.type !== f.tipe) return false;
      if (f.kategori && t.categoryId !== f.kategori) return false;
      // 'YYYY-MM-DD' bisa dibandingkan sebagai string.
      if (f.dari && tanggal < f.dari) return false;
      if (f.sampai && tanggal > f.sampai) return false;
      if (cari && !String(t.note || '').toLowerCase().includes(cari)) return false;
      return true;
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date))
      || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

// Tampilkan filter yang sedang aktif beserta tombol reset.
function renderChipFilter(wadah) {
  const f = filterTransaksi;
  const chip = [];

  if (f.tipe !== 'all') chip.push(`Tipe: ${LABEL_TIPE[f.tipe]}`);
  if (f.kategori) {
    const k = getCategories().find((c) => c.id === f.kategori);
    chip.push(`Kategori: ${k ? k.name : 'Tanpa kategori'}`);
  }
  if (f.dari) chip.push(`Dari ${formatTanggalSingkat(f.dari)}`);
  if (f.sampai) chip.push(`Sampai ${formatTanggalSingkat(f.sampai)}`);
  if (f.cari.trim()) chip.push(`Cari: "${f.cari.trim()}"`);

  wadah.innerHTML = chip.length
    ? chip.map((teks) => `<span class="badge">${esc(teks)}</span>`).join('')
      + '<button type="button" class="btn btn-ghost" data-aksi="reset">Reset filter</button>'
    : '';
}

function renderDaftarTransaksi() {
  const wadah = document.getElementById('daftar-transaksi');
  if (!wadah) return;

  const semua = getTransactions();
  const kategori = new Map(getCategories().map((k) => [k.id, k]));
  const hasil = transaksiTersaring();

  renderChipFilter(document.getElementById('chip-filter'));

  if (semua.length === 0) {
    wadah.innerHTML = `
      <section class="card flex flex-col items-center px-6 py-12 text-center">
        <span class="grid place-items-center w-12 h-12 rounded-full bg-[var(--primary-soft)] text-[var(--primary-fg)]">
          <i data-lucide="receipt-text" class="w-6 h-6"></i>
        </span>
        <h2 class="mt-4 text-base font-medium">Belum ada transaksi</h2>
        <p class="mt-1 max-w-sm text-sm text-[var(--text-muted)]">Mulai catat pemasukan dan pengeluaran supaya Anda tahu ke mana uang pergi bulan ini.</p>
        <button type="button" class="btn btn-primary mt-5" data-aksi="tambah">
          <i data-lucide="plus" class="w-4 h-4"></i>Tambah Transaksi
        </button>
      </section>
    `;
    lucide.createIcons();
    return;
  }

  if (hasil.length === 0) {
    wadah.innerHTML = `
      <section class="card px-6 py-10 text-center">
        <h2 class="text-base font-medium">Tidak ada transaksi yang cocok</h2>
        <p class="mt-1 text-sm text-[var(--text-muted)]">Longgarkan filter atau hapus kata pencarian.</p>
        <button type="button" class="btn btn-ghost mt-4" data-aksi="reset">Reset filter</button>
      </section>
    `;
    lucide.createIcons();
    return;
  }

  // Kelompokkan per tanggal transaksi.
  const grup = new Map();
  hasil.forEach((t) => {
    const tanggal = String(t.date).slice(0, 10);
    if (!grup.has(tanggal)) grup.set(tanggal, []);
    grup.get(tanggal).push(t);
  });

  wadah.innerHTML = [...grup.entries()].map(([tanggal, daftar]) => `
    <section>
      <h3 class="px-1 pb-2 text-xs font-medium tracking-wide text-[var(--text-muted)]">${formatTanggal(tanggal)}</h3>
      <ul class="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        ${daftar.map((t) => `
          <li class="flex items-center gap-3 px-4 py-3">
            ${chipKategori(kategori.get(t.categoryId))}
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">${esc(kategori.get(t.categoryId)?.name || 'Tanpa kategori')}</p>
              <p class="truncate text-xs text-[var(--text-muted)]">${esc(keteranganTransaksi(t, false))}</p>
            </div>
            <p class="shrink-0 text-sm font-medium tabular-nums ${t.type === 'income' ? 'text-income' : 'text-expense'}">${t.type === 'income' ? '+' : '-'}${formatRupiah(t.amount)}</p>
            <div class="flex shrink-0 gap-1">
              <button type="button" class="btn btn-ghost btn-icon" data-aksi="edit" data-id="${esc(t.id)}" aria-label="Edit transaksi">
                <i data-lucide="pencil" class="w-4 h-4"></i>
              </button>
              <button type="button" class="btn btn-ghost btn-icon" style="color:var(--expense)" data-aksi="hapus" data-id="${esc(t.id)}" aria-label="Hapus transaksi">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </div>
          </li>
        `).join('')}
      </ul>
    </section>
  `).join('');

  lucide.createIcons();
}

function resetFilter() {
  filterTransaksi = { ...FILTER_AWAL };
  renderTransactions();
}

// Ekspor transaksi yang sedang tampil (hasil filter) ke CSV.
function eksporCSV() {
  const daftar = transaksiTersaring();
  if (daftar.length === 0) {
    alert('Tidak ada transaksi untuk diekspor.');
    return;
  }

  const kategori = new Map(getCategories().map((k) => [k.id, k.name]));
  const baris = [['Tanggal', 'Tipe', 'Kategori', 'Deskripsi', 'Metode Pembayaran', 'Nominal']];

  daftar.forEach((t) => {
    baris.push([
      String(t.date).slice(0, 10),
      LABEL_TIPE[t.type] || t.type,
      kategori.get(t.categoryId) || 'Tanpa kategori',
      t.note || '',
      LABEL_METODE[t.paymentMethod] || LABEL_METODE.cash,
      t.amount,
    ]);
  });

  // BOM supaya Excel membaca UTF-8; pemisah ';' sesuai Excel locale Indonesia.
  const csv = '\uFEFF' + baris.map((kolom) => kolom.map(selCSV).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const tautan = document.createElement('a');
  tautan.href = url;
  tautan.download = `transaksi-${keISOLokal(new Date())}.csv`;
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  URL.revokeObjectURL(url);
}

// Satu sel CSV: kutip ganda digandakan, teks yang diawali = + - @ dinetralkan
// supaya tidak dieksekusi sebagai formula oleh spreadsheet.
function selCSV(nilai) {
  let teks = String(nilai ?? '');
  if (/^[=+\-@\t\r]/.test(teks)) teks = "'" + teks;
  return `"${teks.replace(/"/g, '""')}"`;
}

/* --- Modal tambah/edit transaksi ---------------------------------- */

let modalTransaksi = null; // elemen <dialog>, dibuat sekali saat pertama dibutuhkan
let idDiedit = null; // null = mode tambah

function pastikanModalTransaksi() {
  if (modalTransaksi) return modalTransaksi;

  const dialog = document.createElement('dialog');
  dialog.id = 'modal-transaksi';
  dialog.className = 'modal w-[calc(100%-2rem)] max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0 text-[var(--text)]';
  dialog.innerHTML = `
    <form id="form-transaksi" class="max-h-[90vh] space-y-4 overflow-y-auto p-5" novalidate>
      <div class="flex items-center justify-between gap-3">
        <h2 id="modal-judul" class="text-base font-medium">Tambah Transaksi</h2>
        <button type="button" class="btn btn-ghost btn-icon" data-tutup aria-label="Tutup">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <fieldset>
        <legend class="mb-1 text-xs text-[var(--text-muted)]">Tipe</legend>
        <div class="grid grid-cols-2 gap-2">
          <label class="pilihan-tipe">
            <input type="radio" name="tipe" value="expense" checked />
            <i data-lucide="arrow-up-right" class="w-4 h-4"></i>Pengeluaran
          </label>
          <label class="pilihan-tipe">
            <input type="radio" name="tipe" value="income" />
            <i data-lucide="arrow-down-left" class="w-4 h-4"></i>Pemasukan
          </label>
        </div>
      </fieldset>

      <label class="block">
        <span class="mb-1 block text-xs text-[var(--text-muted)]">Tanggal</span>
        <input id="f-tanggal" type="date" class="input" required />
      </label>

      <label class="block">
        <span class="mb-1 block text-xs text-[var(--text-muted)]">Kategori</span>
        <select id="f-kategori" class="input" required></select>
      </label>

      <label class="block">
        <span class="mb-1 block text-xs text-[var(--text-muted)]">Nominal</span>
        <input id="f-nominal" type="text" inputmode="numeric" class="input tabular-nums" placeholder="0" autocomplete="off" />
      </label>

      <label class="block">
        <span class="mb-1 block text-xs text-[var(--text-muted)]">Deskripsi (opsional)</span>
        <input id="f-deskripsi" type="text" class="input" maxlength="120" placeholder="Mis. Makan siang" />
      </label>

      <label class="block">
        <span class="mb-1 block text-xs text-[var(--text-muted)]">Metode Pembayaran</span>
        <select id="f-metode" class="input">
          ${Object.entries(LABEL_METODE).map(([nilai, label]) => opsi(nilai, label, 'cash')).join('')}
        </select>
      </label>

      <p id="form-error" class="text-sm" style="color:var(--expense)" role="alert" hidden></p>

      <div class="flex justify-end gap-2 pt-1">
        <button type="button" class="btn btn-ghost" data-tutup>Batal</button>
        <button type="submit" class="btn btn-primary">Simpan</button>
      </div>
    </form>
  `;
  document.body.appendChild(dialog);

  dialog.querySelectorAll('[data-tutup]').forEach((tombol) => {
    tombol.addEventListener('click', () => dialog.close());
  });

  // Klik area gelap di luar kotak dialog = tutup.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.querySelectorAll('input[name="tipe"]').forEach((radio) => {
    radio.addEventListener('change', () => isiPilihanKategori(dialog));
  });

  // Nominal diformat ribuan saat diketik.
  const inputNominal = dialog.querySelector('#f-nominal');
  inputNominal.addEventListener('input', () => {
    const digit = inputNominal.value.replace(/\D/g, '').slice(0, 13);
    inputNominal.value = digit ? formatAngka(Number(digit)) : '';
  });

  dialog.querySelector('#form-transaksi').addEventListener('submit', simpanFormTransaksi);

  modalTransaksi = dialog;
  return dialog;
}

// Isi dropdown kategori sesuai tipe yang dipilih; pertahankan pilihan kalau masih valid.
function isiPilihanKategori(dialog, terpilih) {
  const tipe = dialog.querySelector('input[name="tipe"]:checked').value;
  const pilih = dialog.querySelector('#f-kategori');
  const kategori = getCategories().filter((k) => k.type === tipe);

  pilih.innerHTML = kategori.length
    ? kategori.map((k) => `<option value="${esc(k.id)}">${esc(k.name)}</option>`).join('')
    : '<option value="">Belum ada kategori</option>';
  pilih.value = kategori.some((k) => k.id === terpilih) ? terpilih : (kategori[0]?.id ?? '');
}

function tampilkanErrorForm(pesan) {
  const el = modalTransaksi.querySelector('#form-error');
  el.textContent = pesan;
  el.hidden = !pesan;
}

function bukaModalTransaksi(transaksi = null) {
  const dialog = pastikanModalTransaksi();
  const form = dialog.querySelector('#form-transaksi');
  idDiedit = transaksi ? transaksi.id : null;

  dialog.querySelector('#modal-judul').textContent = transaksi ? 'Edit Transaksi' : 'Tambah Transaksi';

  const tipe = transaksi && LABEL_TIPE[transaksi.type] ? transaksi.type : 'expense';
  form.querySelector(`input[name="tipe"][value="${tipe}"]`).checked = true;

  form.querySelector('#f-tanggal').value = transaksi
    ? String(transaksi.date).slice(0, 10)
    : keISOLokal(new Date());
  form.querySelector('#f-nominal').value = transaksi ? formatAngka(transaksi.amount) : '';
  form.querySelector('#f-deskripsi').value = transaksi ? transaksi.note || '' : '';
  form.querySelector('#f-metode').value = transaksi ? transaksi.paymentMethod || 'cash' : 'cash';
  isiPilihanKategori(dialog, transaksi ? transaksi.categoryId : '');

  tampilkanErrorForm('');
  lucide.createIcons();
  dialog.showModal();
}

function simpanFormTransaksi(event) {
  event.preventDefault();
  const form = event.currentTarget;

  const data = {
    type: form.querySelector('input[name="tipe"]:checked').value,
    date: form.querySelector('#f-tanggal').value,
    categoryId: form.querySelector('#f-kategori').value,
    amount: Number(form.querySelector('#f-nominal').value.replace(/\D/g, '')),
    note: form.querySelector('#f-deskripsi').value,
    paymentMethod: form.querySelector('#f-metode').value,
  };

  if (!data.date) return tampilkanErrorForm('Tanggal wajib diisi.');
  if (!data.categoryId) return tampilkanErrorForm('Pilih kategori terlebih dahulu.');
  if (!Number.isFinite(data.amount) || data.amount <= 0) {
    return tampilkanErrorForm('Nominal harus lebih dari 0.');
  }

  try {
    if (idDiedit) updateTransaction(idDiedit, data);
    else addTransaction(data);
  } catch (err) {
    return tampilkanErrorForm(err.message);
  }

  modalTransaksi.close();
  renderDaftarTransaksi();
}

function hapusTransaksi(id) {
  const t = getTransactions().find((item) => item.id === id);
  if (!t) return;

  const kategori = getCategories().find((k) => k.id === t.categoryId);
  const pesan = `Hapus transaksi ${kategori ? kategori.name : 'tanpa kategori'} sebesar ${formatRupiah(t.amount)}? Tindakan ini tidak bisa dibatalkan.`;
  if (!confirm(pesan)) return;

  try {
    deleteTransaction(id);
  } catch (err) {
    alert(err.message);
    return;
  }
  renderDaftarTransaksi();
}

/* --- Render halaman Transaksi ------------------------------------- */

function renderTransactions() {
  const f = filterTransaksi;

  const opsiTipe = [
    opsi('all', 'Semua', f.tipe),
    opsi('income', 'Pemasukan', f.tipe),
    opsi('expense', 'Pengeluaran', f.tipe),
  ].join('');

  const opsiKategori = [
    '<option value="">Semua kategori</option>',
    ...getCategories().map((k) => opsi(k.id, k.name, f.kategori)),
  ].join('');

  appEl.innerHTML = `
    <div class="space-y-4">
      <div class="page flex flex-wrap items-center justify-end gap-2">
        <button id="btn-export" type="button" class="btn btn-ghost">
          <i data-lucide="download" class="w-4 h-4"></i>Export CSV
        </button>
        <button id="btn-tambah" type="button" class="btn btn-primary">
          <i data-lucide="plus" class="w-4 h-4"></i>Tambah Transaksi
        </button>
      </div>

      <section class="card page space-y-3">
        <div class="relative">
          <i data-lucide="search" class="pointer-events-none absolute left-3 top-1/2 w-4 h-4 -translate-y-1/2 text-[var(--text-muted)]"></i>
          <input id="filter-cari" type="search" class="input pl-9" placeholder="Cari deskripsi transaksi" value="${esc(f.cari)}" aria-label="Cari deskripsi transaksi" />
        </div>

        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label class="block">
            <span class="mb-1 block text-xs text-[var(--text-muted)]">Tipe</span>
            <select id="filter-tipe" class="input">${opsiTipe}</select>
          </label>
          <label class="block">
            <span class="mb-1 block text-xs text-[var(--text-muted)]">Kategori</span>
            <select id="filter-kategori" class="input">${opsiKategori}</select>
          </label>
          <label class="block">
            <span class="mb-1 block text-xs text-[var(--text-muted)]">Dari tanggal</span>
            <input id="filter-dari" type="date" class="input" value="${esc(f.dari)}" />
          </label>
          <label class="block">
            <span class="mb-1 block text-xs text-[var(--text-muted)]">Sampai tanggal</span>
            <input id="filter-sampai" type="date" class="input" value="${esc(f.sampai)}" />
          </label>
        </div>

        <div id="chip-filter" class="flex flex-wrap items-center gap-2"></div>
      </section>

      <div id="daftar-transaksi" class="space-y-4"></div>
    </div>
  `;

  const ambil = (id) => document.getElementById(id);

  ambil('btn-tambah').addEventListener('click', () => bukaModalTransaksi());
  ambil('btn-export').addEventListener('click', eksporCSV);

  // Filter hanya menggambar ulang daftar, supaya fokus input pencarian tidak hilang.
  ambil('filter-cari').addEventListener('input', (e) => {
    filterTransaksi.cari = e.target.value;
    renderDaftarTransaksi();
  });
  ambil('filter-tipe').addEventListener('change', (e) => {
    filterTransaksi.tipe = e.target.value;
    renderDaftarTransaksi();
  });
  ambil('filter-kategori').addEventListener('change', (e) => {
    filterTransaksi.kategori = e.target.value;
    renderDaftarTransaksi();
  });
  ambil('filter-dari').addEventListener('change', (e) => {
    filterTransaksi.dari = e.target.value;
    renderDaftarTransaksi();
  });
  ambil('filter-sampai').addEventListener('change', (e) => {
    filterTransaksi.sampai = e.target.value;
    renderDaftarTransaksi();
  });

  ambil('chip-filter').addEventListener('click', (e) => {
    if (e.target.closest('[data-aksi="reset"]')) resetFilter();
  });

  // Satu listener untuk semua tombol di dalam daftar (edit, hapus, empty state).
  ambil('daftar-transaksi').addEventListener('click', (e) => {
    const tombol = e.target.closest('button[data-aksi]');
    if (!tombol) return;

    const { aksi, id } = tombol.dataset;
    if (aksi === 'tambah') bukaModalTransaksi();
    else if (aksi === 'reset') resetFilter();
    else if (aksi === 'edit') {
      const t = getTransactions().find((item) => item.id === id);
      if (t) bukaModalTransaksi(t);
    } else if (aksi === 'hapus') hapusTransaksi(id);
  });

  renderDaftarTransaksi();
  lucide.createIcons();
}

/* ------------------------------------------------------------------ */
/* Halaman: Anggaran                                                   */
/* ------------------------------------------------------------------ */

// Bulan/tahun yang sedang dilihat di halaman Anggaran.
let anggaranAktif = { month: new Date().getMonth() + 1, year: new Date().getFullYear() };
let modalAnggaran = null;
let idAnggaranDiedit = null;

// Pindah bulan tanpa mengubah anggaranAktif yang valid (Date menormalkan bulan 0/13).
function geserBulan(selisih) {
  const d = new Date(anggaranAktif.year, anggaranAktif.month - 1 + selisih, 1);
  anggaranAktif = { month: d.getMonth() + 1, year: d.getFullYear() };
  renderBudgets();
}

// Warna progress: hijau <70%, kuning 70-90%, merah >90%.
// '--warning' sengaja pakai fallback: belum tentu ada di stylesheet.
function warnaProgress(persen) {
  if (persen > 90) return 'var(--expense)';
  if (persen >= 70) return 'var(--warning, #f59e0b)';
  return 'var(--income)';
}

function renderBudgets() {
  const { month, year } = anggaranAktif;
  const kunci = `${year}-${String(month).padStart(2, '0')}`;
  const kategori = new Map(getCategories().map((k) => [k.id, k]));
  const anggaran = getBudgets().filter((b) => Number(b.month) === month && Number(b.year) === year);

  // Terpakai per kategori: hanya transaksi pengeluaran di bulan/tahun yang dilihat.
  const terpakai = new Map();
  getTransactions().forEach((t) => {
    if (t.type !== 'expense' || kunciBulan(t.date) !== kunci) return;
    terpakai.set(t.categoryId, (terpakai.get(t.categoryId) || 0) + (Number(t.amount) || 0));
  });

  const totalAnggaran = anggaran.reduce((jumlah, b) => jumlah + (Number(b.amount) || 0), 0);
  const totalTerpakai = anggaran.reduce((jumlah, b) => jumlah + (terpakai.get(b.categoryId) || 0), 0);
  const labelBulanAktif = FORMAT_BULAN_PANJANG.format(new Date(year, month - 1, 1));

  const daftar = anggaran.map((b) => {
    const k = kategori.get(b.categoryId);
    const batas = Number(b.amount) || 0;
    const pakai = terpakai.get(b.categoryId) || 0;
    const persen = batas > 0 ? Math.round((pakai / batas) * 100) : 0;
    const sisa = batas - pakai;
    const lebih = pakai > batas;

    return `
      <li class="px-4 py-3">
        <div class="flex items-start gap-3">
          ${chipKategori(k)}
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <div class="flex min-w-0 flex-wrap items-center gap-2">
                <p class="truncate text-sm font-medium">${esc(k ? k.name : 'Tanpa kategori')}</p>
                ${lebih ? '<span class="badge badge-expense">Melebihi anggaran</span>' : ''}
              </div>
              <span class="shrink-0 text-sm font-medium tabular-nums">${persen}%</span>
            </div>
            <div class="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(persen, 100)}" aria-label="Pemakaian anggaran ${esc(k ? k.name : 'tanpa kategori')}">
              <div class="h-full rounded-full" style="width:${Math.min(persen, 100)}%;background-color:${warnaProgress(persen)}"></div>
            </div>
            <div class="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--text-muted)] tabular-nums">
              <span>Anggaran ${formatRupiah(batas)}</span>
              <span>Terpakai ${formatRupiah(pakai)}</span>
              <span>Sisa ${formatRupiah(sisa)}</span>
            </div>
          </div>
          <div class="flex shrink-0 gap-1">
            <button type="button" class="btn btn-ghost btn-icon" data-aksi="edit" data-id="${esc(b.id)}" aria-label="Edit anggaran ${esc(k ? k.name : '')}">
              <i data-lucide="pencil" class="w-4 h-4"></i>
            </button>
            <button type="button" class="btn btn-ghost btn-icon" style="color:var(--expense)" data-aksi="hapus" data-id="${esc(b.id)}" aria-label="Hapus anggaran ${esc(k ? k.name : '')}">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      </li>
    `;
  }).join('');

  appEl.innerHTML = `
    <div class="space-y-4">
      <div class="page flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-1">
          <button type="button" id="btn-bulan-sebelumnya" class="btn btn-ghost btn-icon" aria-label="Bulan sebelumnya">
            <i data-lucide="chevron-left" class="w-4 h-4"></i>
          </button>
          <p class="min-w-[9.5rem] text-center text-sm font-medium" aria-live="polite">${labelBulanAktif}</p>
          <button type="button" id="btn-bulan-berikutnya" class="btn btn-ghost btn-icon" aria-label="Bulan berikutnya">
            <i data-lucide="chevron-right" class="w-4 h-4"></i>
          </button>
        </div>
        <button type="button" class="btn btn-primary" data-buka-anggaran>
          <i data-lucide="plus" class="w-4 h-4"></i>Atur Anggaran
        </button>
      </div>

      <div class="grid gap-4 md:grid-cols-3 page">
        ${kartuRingkasan('Total Anggaran', totalAnggaran, 'target', 'bg-[var(--primary-soft)] text-[var(--primary-fg)]')}
        ${kartuRingkasan('Total Terpakai', totalTerpakai, 'arrow-up-right', 'bg-expense/10 text-expense')}
        ${kartuRingkasan('Total Sisa', totalAnggaran - totalTerpakai, 'piggy-bank', 'bg-income/10 text-income')}
      </div>

      ${anggaran.length === 0 ? `
        <section class="card page flex flex-col items-center px-6 py-12 text-center">
          <span class="grid place-items-center w-12 h-12 rounded-full bg-[var(--primary-soft)] text-[var(--primary-fg)]">
            <i data-lucide="target" class="w-6 h-6"></i>
          </span>
          <h2 class="mt-4 text-base font-medium">Belum ada anggaran</h2>
          <p class="mt-1 max-w-sm text-sm text-[var(--text-muted)]">Tetapkan batas pengeluaran per kategori untuk bulan ini supaya pengeluaran lebih terkendali.</p>
          <button type="button" class="btn btn-primary mt-5" data-buka-anggaran>
            <i data-lucide="plus" class="w-4 h-4"></i>Atur Anggaran
          </button>
        </section>
      ` : `
        <ul id="daftar-anggaran" class="page divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          ${daftar}
        </ul>
      `}
    </div>
  `;

  document.getElementById('btn-bulan-sebelumnya').addEventListener('click', () => geserBulan(-1));
  document.getElementById('btn-bulan-berikutnya').addEventListener('click', () => geserBulan(1));

  appEl.querySelectorAll('[data-buka-anggaran]').forEach((tombol) => {
    tombol.addEventListener('click', () => bukaModalAnggaran());
  });

  document.getElementById('daftar-anggaran')?.addEventListener('click', (e) => {
    const tombol = e.target.closest('button[data-aksi]');
    if (!tombol) return;

    const { aksi, id } = tombol.dataset;
    if (aksi === 'edit') {
      const b = getBudgets().find((item) => item.id === id);
      if (b) bukaModalAnggaran(b);
    } else if (aksi === 'hapus') {
      hapusAnggaran(id);
    }
  });

  lucide.createIcons();
}

/* --- Modal atur/edit anggaran ------------------------------------- */

function pastikanModalAnggaran() {
  if (modalAnggaran) return modalAnggaran;

  const dialog = document.createElement('dialog');
  dialog.id = 'modal-anggaran';
  dialog.className = 'modal w-[calc(100%-2rem)] max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0 text-[var(--text)]';
  dialog.innerHTML = `
    <form id="form-anggaran" class="max-h-[90vh] space-y-4 overflow-y-auto p-5" novalidate>
      <div class="flex items-center justify-between gap-3">
        <h2 id="anggaran-judul" class="text-base font-medium">Atur Anggaran</h2>
        <button type="button" class="btn btn-ghost btn-icon" data-tutup aria-label="Tutup">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <label class="block">
        <span class="mb-1 block text-xs text-[var(--text-muted)]">Kategori pengeluaran</span>
        <select id="a-kategori" class="input" required></select>
      </label>

      <label class="block">
        <span class="mb-1 block text-xs text-[var(--text-muted)]">Nominal anggaran</span>
        <input id="a-nominal" type="text" inputmode="numeric" class="input tabular-nums" placeholder="0" autocomplete="off" />
      </label>

      <div class="grid grid-cols-2 gap-3">
        <label class="block">
          <span class="mb-1 block text-xs text-[var(--text-muted)]">Bulan</span>
          <select id="a-bulan" class="input"></select>
        </label>
        <label class="block">
          <span class="mb-1 block text-xs text-[var(--text-muted)]">Tahun</span>
          <select id="a-tahun" class="input"></select>
        </label>
      </div>

      <p id="anggaran-error" class="text-sm" style="color:var(--expense)" role="alert" hidden></p>

      <div class="flex justify-end gap-2 pt-1">
        <button type="button" class="btn btn-ghost" data-tutup>Batal</button>
        <button type="submit" class="btn btn-primary">Simpan</button>
      </div>
    </form>
  `;
  document.body.appendChild(dialog);

  dialog.querySelectorAll('[data-tutup]').forEach((tombol) => {
    tombol.addEventListener('click', () => dialog.close());
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  // Nominal diformat ribuan saat diketik.
  const inputNominal = dialog.querySelector('#a-nominal');
  inputNominal.addEventListener('input', () => {
    const digit = inputNominal.value.replace(/\D/g, '').slice(0, 13);
    inputNominal.value = digit ? formatAngka(Number(digit)) : '';
  });

  dialog.querySelector('#form-anggaran').addEventListener('submit', simpanFormAnggaran);

  modalAnggaran = dialog;
  return dialog;
}

function tampilkanErrorAnggaran(pesan) {
  const el = modalAnggaran.querySelector('#anggaran-error');
  el.textContent = pesan;
  el.hidden = !pesan;
}

// Tahun di sekitar tahun terpilih, supaya tahun yang sedang diedit selalu ada di daftar.
function opsiTahun(terpilih) {
  const hasil = [];
  for (let tahun = terpilih - 2; tahun <= terpilih + 2; tahun++) {
    hasil.push(opsi(String(tahun), String(tahun), String(terpilih)));
  }
  return hasil.join('');
}

function bukaModalAnggaran(anggaran = null) {
  const dialog = pastikanModalAnggaran();
  const form = dialog.querySelector('#form-anggaran');
  idAnggaranDiedit = anggaran ? anggaran.id : null;

  dialog.querySelector('#anggaran-judul').textContent = anggaran ? 'Edit Anggaran' : 'Atur Anggaran';

  // Dropdown kategori membaca data terbaru supaya kategori yang baru ditambah/dihapus langsung ikut.
  const kategori = getCategories().filter((k) => k.type === 'expense');
  form.querySelector('#a-kategori').innerHTML = kategori.length
    ? kategori.map((k) => opsi(k.id, k.name, anggaran ? anggaran.categoryId : '')).join('')
    : '<option value="">Belum ada kategori pengeluaran</option>';

  const bulan = anggaran ? Number(anggaran.month) : anggaranAktif.month;
  const tahun = anggaran ? Number(anggaran.year) : anggaranAktif.year;

  form.querySelector('#a-bulan').innerHTML = NAMA_BULAN
    .map((nama, i) => opsi(String(i + 1), nama, String(bulan)))
    .join('');
  form.querySelector('#a-tahun').innerHTML = opsiTahun(tahun);
  form.querySelector('#a-nominal').value = anggaran ? formatAngka(anggaran.amount) : '';

  tampilkanErrorAnggaran('');
  lucide.createIcons();
  dialog.showModal();
}

function simpanFormAnggaran(event) {
  event.preventDefault();
  const form = event.currentTarget;

  const data = {
    categoryId: form.querySelector('#a-kategori').value,
    amount: Number(form.querySelector('#a-nominal').value.replace(/\D/g, '')),
    month: Number(form.querySelector('#a-bulan').value),
    year: Number(form.querySelector('#a-tahun').value),
  };

  if (!data.categoryId) return tampilkanErrorAnggaran('Pilih kategori pengeluaran.');
  if (!Number.isFinite(data.amount) || data.amount <= 0) {
    return tampilkanErrorAnggaran('Nominal anggaran harus lebih dari 0.');
  }

  try {
    if (idAnggaranDiedit) updateBudget(idAnggaranDiedit, data);
    else addBudget(data);
  } catch (err) {
    return tampilkanErrorAnggaran(err.message);
  }

  // Tampilkan bulan anggaran yang baru disimpan.
  anggaranAktif = { month: data.month, year: data.year };
  modalAnggaran.close();
  renderBudgets();
}

function hapusAnggaran(id) {
  const b = getBudgets().find((item) => item.id === id);
  if (!b) return;

  const k = getCategories().find((c) => c.id === b.categoryId);
  const pesan = `Hapus anggaran ${k ? k.name : 'tanpa kategori'} sebesar ${formatRupiah(b.amount)}? Transaksinya tidak ikut terhapus.`;
  if (!confirm(pesan)) return;

  try {
    deleteBudget(id);
  } catch (err) {
    alert(err.message);
    return;
  }
  renderBudgets();
}

/* ------------------------------------------------------------------ */
/* Halaman: Laporan                                                    */
/* ------------------------------------------------------------------ */

// Filter laporan: bulanan (bulan + tahun) atau tahunan (tahun saja).
let laporanAktif = {
  periode: 'bulanan',
  month: new Date().getMonth() + 1,
  year: new Date().getFullYear(),
};

function labelPeriodeLaporan() {
  const { periode, month, year } = laporanAktif;
  return periode === 'tahunan'
    ? `Tahun ${year}`
    : FORMAT_BULAN_PANJANG.format(new Date(year, month - 1, 1));
}

// Transaksi di dalam periode laporan terpilih.
function transaksiPeriodeLaporan() {
  const { periode, month, year } = laporanAktif;
  const awalan = periode === 'tahunan'
    ? String(year)
    : `${year}-${String(month).padStart(2, '0')}`;
  return getTransactions().filter((t) => String(t.date).slice(0, awalan.length) === awalan);
}

// Jumlah hari periode untuk rata-rata harian. Periode yang sedang berjalan
// dihitung sampai hari ini supaya rata-ratanya tidak terlalu kecil.
function jumlahHariPeriode() {
  const { periode, month, year } = laporanAktif;
  const kini = new Date();
  const awal = periode === 'tahunan' ? new Date(year, 0, 1) : new Date(year, month - 1, 1);
  const akhir = periode === 'tahunan' ? new Date(year + 1, 0, 1) : new Date(year, month, 1);
  const satuHari = 86400000;

  if (kini >= awal && kini < akhir) return Math.floor((kini - awal) / satuHari) + 1;
  return Math.round((akhir - awal) / satuHari);
}

function renderReports() {
  const { periode, month, year } = laporanAktif;
  const transaksi = transaksiPeriodeLaporan();
  const kategori = new Map(getCategories().map((k) => [k.id, k]));
  const labelPeriode = labelPeriodeLaporan();

  // Filter periode. Bulan hanya muncul untuk laporan bulanan.
  const filter = `
    <section class="card page no-print">
      <div class="flex flex-wrap items-end gap-3">
        <label class="block w-full sm:w-40">
          <span class="mb-1 block text-xs text-[var(--text-muted)]">Periode</span>
          <select id="l-periode" class="input">
            ${opsi('bulanan', 'Bulanan', periode)}
            ${opsi('tahunan', 'Tahunan', periode)}
          </select>
        </label>
        ${periode === 'bulanan' ? `
          <label class="block w-full sm:w-44">
            <span class="mb-1 block text-xs text-[var(--text-muted)]">Bulan</span>
            <select id="l-bulan" class="input">
              ${NAMA_BULAN.map((nama, i) => opsi(String(i + 1), nama, String(month))).join('')}
            </select>
          </label>
        ` : ''}
        <label class="block w-full sm:w-28">
          <span class="mb-1 block text-xs text-[var(--text-muted)]">Tahun</span>
          <select id="l-tahun" class="input">${opsiTahun(year)}</select>
        </label>
        <button type="button" id="btn-cetak" class="btn btn-primary sm:ml-auto">
          <i data-lucide="printer" class="w-4 h-4"></i>Cetak / PDF
        </button>
      </div>
    </section>
  `;

  const judulCetak = `
    <header class="print-only mb-4">
      <h2 class="text-lg font-semibold">Laporan Keuangan ${esc(labelPeriode)}</h2>
      <p class="text-xs text-[var(--text-muted)]">Dicetak ${formatTanggal(new Date())}</p>
    </header>
  `;

  if (transaksi.length === 0) {
    appEl.innerHTML = `
      <div class="space-y-4">
        ${filter}
        <section class="card page flex flex-col items-center px-6 py-12 text-center">
          <span class="grid place-items-center w-12 h-12 rounded-full bg-[var(--primary-soft)] text-[var(--primary-fg)]">
            <i data-lucide="pie-chart" class="w-6 h-6"></i>
          </span>
          <h2 class="mt-4 text-base font-medium">Belum ada transaksi di ${esc(labelPeriode)}</h2>
          <p class="mt-1 max-w-sm text-sm text-[var(--text-muted)]">Pilih periode lain atau catat transaksi supaya laporan bisa dihitung.</p>
          <a href="#/transactions" class="btn btn-primary mt-5">
            <i data-lucide="plus" class="w-4 h-4"></i>Tambah Transaksi
          </a>
        </section>
      </div>
    `;
    pasangUbahLaporan();
    lucide.createIcons();
    return;
  }

  let totalMasuk = 0;
  let totalKeluar = 0;
  const perKategori = new Map();
  const masukBulan = new Array(12).fill(0);
  const keluarBulan = new Array(12).fill(0);

  transaksi.forEach((t) => {
    const jumlah = Number(t.amount) || 0;
    const bulan = Number(String(t.date).slice(5, 7)) - 1;

    if (t.type === 'income') {
      totalMasuk += jumlah;
      if (bulan >= 0 && bulan < 12) masukBulan[bulan] += jumlah;
    } else {
      totalKeluar += jumlah;
      perKategori.set(t.categoryId, (perKategori.get(t.categoryId) || 0) + jumlah);
      if (bulan >= 0 && bulan < 12) keluarBulan[bulan] += jumlah;
    }
  });

  const selisih = totalMasuk - totalKeluar;
  const hari = jumlahHariPeriode();
  const rataHarian = hari > 0 ? totalKeluar / hari : 0;

  // Breakdown pengeluaran per kategori, terbesar dulu.
  const rincian = [...perKategori.entries()]
    .map(([id, jumlah]) => {
      const k = kategori.get(id);
      return {
        nama: k ? k.name : 'Tanpa kategori',
        warna: warnaKategori(k && k.color),
        jumlah,
        persen: totalKeluar > 0 ? (jumlah / totalKeluar) * 100 : 0,
      };
    })
    .sort((a, b) => b.jumlah - a.jumlah);

  appEl.innerHTML = `
    <div class="space-y-4">
      ${filter}
      ${judulCetak}

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 page">
        ${kartuRingkasan('Total Pemasukan', totalMasuk, 'arrow-down-left', 'bg-income/10 text-income')}
        ${kartuRingkasan('Total Pengeluaran', totalKeluar, 'arrow-up-right', 'bg-expense/10 text-expense')}
        <div class="card">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm text-[var(--text-muted)]">Selisih</p>
              <p class="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums ${selisih >= 0 ? 'text-income' : 'text-expense'}">${selisih >= 0 ? '+' : '-'}${formatRupiah(Math.abs(selisih))}</p>
              <span class="badge mt-1 ${selisih >= 0 ? 'badge-income' : 'badge-expense'}">${selisih >= 0 ? 'Surplus' : 'Defisit'}</span>
            </div>
            <span class="grid shrink-0 place-items-center w-9 h-9 rounded-lg bg-[var(--primary-soft)] text-[var(--primary-fg)]">
              <i data-lucide="scale" class="w-4 h-4"></i>
            </span>
          </div>
        </div>
        ${kartuRingkasan('Rata-rata Pengeluaran Harian', rataHarian, 'calendar-days', 'bg-[var(--primary-soft)] text-[var(--primary-fg)]')}
      </div>

      <section class="card page overflow-hidden p-0">
        <h2 class="px-5 pt-5 text-base font-medium">Pengeluaran per Kategori</h2>
        <p class="px-5 pb-2 text-xs text-[var(--text-muted)]">${esc(labelPeriode)}</p>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <caption class="sr-only">Pengeluaran per kategori pada ${esc(labelPeriode)}</caption>
            <thead>
              <tr class="border-y border-[var(--border)] text-xs text-[var(--text-muted)]">
                <th scope="col" class="px-5 py-2 text-left font-medium">Kategori</th>
                <th scope="col" class="px-5 py-2 text-right font-medium">Nominal</th>
                <th scope="col" class="px-5 py-2 text-right font-medium">Persentase</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border)]">
              ${rincian.length ? rincian.map((r) => `
                <tr>
                  <th scope="row" class="px-5 py-3 text-left font-normal">
                    <span class="flex items-center gap-2">
                      <span class="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style="background-color:${r.warna}"></span>
                      <span class="truncate">${esc(r.nama)}</span>
                    </span>
                  </th>
                  <td class="px-5 py-3 text-right tabular-nums">${formatRupiah(r.jumlah)}</td>
                  <td class="px-5 py-3 text-right tabular-nums">${r.persen.toFixed(1).replace('.', ',')}%</td>
                </tr>
              `).join('') : `
                <tr>
                  <td colspan="3" class="px-5 py-8 text-center text-sm text-[var(--text-muted)]">Belum ada pengeluaran pada periode ini.</td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </section>

      ${periode === 'tahunan' ? `
        <section class="card page">
          <h2 class="text-base font-medium">Pemasukan vs Pengeluaran per Bulan</h2>
          <p class="mt-0.5 text-xs text-[var(--text-muted)]">${esc(labelPeriode)}</p>
          <div class="relative mt-4 h-64">
            <canvas id="chart-laporan-bulanan"></canvas>
          </div>
        </section>
      ` : ''}

      <section class="card page">
        <h2 class="text-base font-medium">Komposisi Pengeluaran</h2>
        <p class="mt-0.5 text-xs text-[var(--text-muted)]">${esc(labelPeriode)}</p>
        <div class="relative mt-4 h-64">
          ${rincian.length
            ? '<canvas id="chart-pie-laporan"></canvas>'
            : '<p class="grid h-full place-items-center text-sm text-[var(--text-muted)]">Belum ada pengeluaran pada periode ini.</p>'}
        </div>
      </section>
    </div>
  `;

  pasangUbahLaporan();
  lucide.createIcons();

  const warna = warnaTema();

  if (rincian.length) chartAktif.push(grafikPie('chart-pie-laporan', rincian, warna));

  if (periode === 'tahunan') {
    chartAktif.push(new Chart(document.getElementById('chart-laporan-bulanan'), {
      type: 'bar',
      data: {
        labels: BULAN_SINGKAT,
        datasets: [
          {
            label: 'Pemasukan',
            data: masukBulan,
            backgroundColor: warna.income,
            borderRadius: 4,
          },
          {
            label: 'Pengeluaran',
            data: keluarBulan,
            backgroundColor: warna.expense,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: warna.text, usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 12 },
          },
          tooltip: {
            callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${formatRupiah(ctx.parsed.y)}` },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: warna.border },
            ticks: { color: warna.text },
          },
          y: {
            beginAtZero: true,
            grid: { color: warna.border },
            border: { display: false },
            ticks: { color: warna.text, callback: (nilai) => formatRupiahRingkas(nilai) },
          },
        },
      },
    }));
  }
}

// Pasang handler filter periode dan tombol cetak di halaman Laporan.
function pasangUbahLaporan() {
  document.getElementById('l-periode').addEventListener('change', (e) => {
    laporanAktif.periode = e.target.value;
    renderReports();
  });

  document.getElementById('l-bulan')?.addEventListener('change', (e) => {
    laporanAktif.month = Number(e.target.value);
    renderReports();
  });

  document.getElementById('l-tahun').addEventListener('change', (e) => {
    laporanAktif.year = Number(e.target.value);
    renderReports();
  });

  document.getElementById('btn-cetak').addEventListener('click', () => {
    // Judul dokumen dipakai sebagai nama file default saat "Save as PDF".
    const judul = document.title;
    document.title = `Laporan Keuangan ${labelPeriodeLaporan()}`;
    window.addEventListener('afterprint', () => { document.title = judul; }, { once: true });
    window.print();
  });
}

/* ------------------------------------------------------------------ */
/* Modal: kelola kategori                                              */
/* ------------------------------------------------------------------ */

let modalKategori = null;
let kategoriDiedit = null; // null = kategori baru

function pastikanModalKategori() {
  if (modalKategori) return modalKategori;

  const dialog = document.createElement('dialog');
  dialog.id = 'modal-kategori';
  dialog.className = 'modal w-[calc(100%-2rem)] max-w-lg rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0 text-[var(--text)]';

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      dialog.close();
      return;
    }
    const tombol = event.target.closest('[data-aksi]');
    if (!tombol) return;

    const { aksi, id } = tombol.dataset;
    if (aksi === 'tutup') dialog.close();
    else if (aksi === 'tambah-kategori') tampilkanFormKategori(null);
    else if (aksi === 'edit-kategori') tampilkanFormKategori(id);
    else if (aksi === 'batal-kategori') tampilkanDaftarKategori();
    else if (aksi === 'hapus-kategori') hapusKategori(id);
  });

  dialog.addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.target.id === 'form-kategori') simpanFormKategori(event.target);
  });

  // Setelah modal ditutup, halaman yang memuat daftar kategori digambar ulang.
  dialog.addEventListener('close', () => {
    if (routeSekarang() === 'settings') render();
  });

  modalKategori = dialog;
  return dialog;
}

// Daftar kategori per tipe dengan tombol edit dan hapus.
function tampilkanDaftarKategori() {
  const dialog = pastikanModalKategori();
  const kategori = getCategories();

  const bagian = (tipe) => {
    const daftar = kategori.filter((k) => k.type === tipe);
    return `
      <section>
        <h3 class="px-1 pb-2 text-xs font-medium tracking-wide text-[var(--text-muted)]">${LABEL_TIPE[tipe]}</h3>
        ${daftar.length ? `
          <ul class="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)]">
            ${daftar.map((k) => `
              <li class="flex items-center gap-3 px-4 py-2.5">
                ${chipKategori(k)}
                <span class="min-w-0 flex-1 truncate text-sm">${esc(k.name)}</span>
                <button type="button" class="btn btn-ghost btn-icon" data-aksi="edit-kategori" data-id="${esc(k.id)}" aria-label="Edit kategori ${esc(k.name)}">
                  <i data-lucide="pencil" class="w-4 h-4"></i>
                </button>
                <button type="button" class="btn btn-ghost btn-icon" style="color:var(--expense)" data-aksi="hapus-kategori" data-id="${esc(k.id)}" aria-label="Hapus kategori ${esc(k.name)}">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
              </li>
            `).join('')}
          </ul>
        ` : '<p class="rounded-xl border border-dashed border-[var(--border)] px-4 py-4 text-sm text-[var(--text-muted)]">Belum ada kategori.</p>'}
      </section>
    `;
  };

  dialog.innerHTML = `
    <div class="flex max-h-[85vh] flex-col">
      <div class="flex items-center justify-between gap-3 border-b border-[var(--border)] p-5 pb-4">
        <h2 class="text-base font-medium">Kelola Kategori</h2>
        <button type="button" class="btn btn-ghost btn-icon" data-aksi="tutup" aria-label="Tutup">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>
      <div class="space-y-4 overflow-y-auto p-5 pt-4">
        <button type="button" class="btn btn-primary w-full" data-aksi="tambah-kategori">
          <i data-lucide="plus" class="w-4 h-4"></i>Tambah Kategori
        </button>
        ${bagian('income')}
        ${bagian('expense')}
      </div>
    </div>
  `;
  lucide.createIcons();
}

// Form tambah/edit kategori: nama, tipe, preset icon, preset warna.
function tampilkanFormKategori(id) {
  const dialog = pastikanModalKategori();
  const lama = getCategories().find((k) => k.id === id) || null;
  kategoriDiedit = lama ? lama.id : null;

  const tipe = lama ? lama.type : 'expense';
  const ikonTerpilih = ikonKategori(lama);
  const warnaTerpilih = warnaKategori(lama && lama.color);
  // Preset lama yang tidak ada di daftar tetap ditampilkan supaya tidak hilang saat edit.
  const ikonPreset = IKON_KATEGORI.includes(ikonTerpilih) ? IKON_KATEGORI : [ikonTerpilih, ...IKON_KATEGORI];
  const warnaPreset = WARNA_KATEGORI.includes(warnaTerpilih) ? WARNA_KATEGORI : [warnaTerpilih, ...WARNA_KATEGORI];

  dialog.innerHTML = `
    <div class="flex max-h-[85vh] flex-col">
      <div class="flex items-center justify-between gap-3 border-b border-[var(--border)] p-5 pb-4">
        <h2 class="text-base font-medium">${lama ? 'Edit Kategori' : 'Tambah Kategori'}</h2>
        <button type="button" class="btn btn-ghost btn-icon" data-aksi="batal-kategori" aria-label="Kembali">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <form id="form-kategori" class="space-y-4 overflow-y-auto p-5 pt-4" novalidate>
        <label class="block">
          <span class="mb-1 block text-xs text-[var(--text-muted)]">Nama</span>
          <input id="k-nama" type="text" class="input" maxlength="40" value="${esc(lama ? lama.name : '')}" placeholder="Mis. Kopi" required />
        </label>

        <fieldset>
          <legend class="mb-1 text-xs text-[var(--text-muted)]">Tipe</legend>
          <div class="grid grid-cols-2 gap-2">
            <label class="pilihan-tipe">
              <input type="radio" name="k-tipe" value="expense"${tipe === 'expense' ? ' checked' : ''} />
              <i data-lucide="arrow-up-right" class="w-4 h-4"></i>Pengeluaran
            </label>
            <label class="pilihan-tipe">
              <input type="radio" name="k-tipe" value="income"${tipe === 'income' ? ' checked' : ''} />
              <i data-lucide="arrow-down-left" class="w-4 h-4"></i>Pemasukan
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend class="mb-1 text-xs text-[var(--text-muted)]">Icon</legend>
          <div class="grid grid-cols-6 gap-2 sm:grid-cols-8">
            ${ikonPreset.map((ikon) => `
              <label class="pilihan-ikon" title="${esc(ikon)}">
                <input type="radio" name="k-ikon" value="${esc(ikon)}"${ikon === ikonTerpilih ? ' checked' : ''} aria-label="Icon ${esc(ikon)}" />
                <i data-lucide="${esc(ikon)}" class="w-4 h-4"></i>
              </label>
            `).join('')}
          </div>
        </fieldset>

        <fieldset>
          <legend class="mb-1 text-xs text-[var(--text-muted)]">Warna</legend>
          <div class="flex flex-wrap gap-2">
            ${warnaPreset.map((warna) => `
              <label class="pilihan-warna" style="--warna:${warna}" title="${warna}">
                <input type="radio" name="k-warna" value="${warna}"${warna === warnaTerpilih ? ' checked' : ''} aria-label="Warna ${warna}" />
              </label>
            `).join('')}
          </div>
        </fieldset>

        <p id="kategori-error" class="text-sm" style="color:var(--expense)" role="alert" hidden></p>

        <div class="flex justify-end gap-2 pt-1">
          <button type="button" class="btn btn-ghost" data-aksi="batal-kategori">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan</button>
        </div>
      </form>
    </div>
  `;
  lucide.createIcons();
}

function simpanFormKategori(form) {
  const nama = form.querySelector('#k-nama').value.trim();
  const tipe = form.querySelector('input[name="k-tipe"]:checked').value;
  const ikon = form.querySelector('input[name="k-ikon"]:checked')?.value || 'tag';
  const warna = form.querySelector('input[name="k-warna"]:checked')?.value || '#78716c';
  const galat = form.querySelector('#kategori-error');

  const tampilkanGalat = (pesan) => {
    galat.textContent = pesan;
    galat.hidden = false;
  };

  if (!nama) return tampilkanGalat('Nama kategori wajib diisi.');

  try {
    if (kategoriDiedit) updateCategory(kategoriDiedit, { name: nama, type: tipe, icon: ikon, color: warna });
    else addCategory({ name: nama, type: tipe, icon: ikon, color: warna });
  } catch (err) {
    return tampilkanGalat(err.message);
  }

  tampilkanDaftarKategori();
}

function hapusKategori(id) {
  const kategori = getCategories();
  const target = kategori.find((k) => k.id === id);
  if (!target) return;

  const terkait = getTransactions().filter((t) => t.categoryId === id).length;
  const anggaranTerkait = getBudgets().filter((b) => b.categoryId === id).length;
  const cadangan = kategori.find(
    (k) => k.id !== id && k.type === target.type && k.name.trim().toLowerCase() === 'lainnya'
  );

  // Tidak ada tempat memindahkan transaksi: tolak sebelum menghapus.
  if (terkait && !cadangan) {
    alert(`Kategori "${target.name}" masih dipakai ${terkait} transaksi. Buat kategori "Lainnya" untuk tipe ${LABEL_TIPE[target.type]} dulu supaya transaksinya bisa dipindahkan.`);
    return;
  }

  const catatan = [];
  if (terkait) catatan.push(`${terkait} transaksi akan dipindahkan ke "Lainnya".`);
  if (anggaranTerkait) catatan.push(`${anggaranTerkait} anggaran kategori ini ikut dihapus.`);

  const pesan = `Hapus kategori "${target.name}"?${catatan.length ? ' ' + catatan.join(' ') : ''}`;
  if (!confirm(pesan)) return;

  try {
    deleteCategory(id);
  } catch (err) {
    alert(err.message);
    return;
  }

  if (filterTransaksi.kategori === id) filterTransaksi.kategori = '';
  tampilkanDaftarKategori();
}

function bukaKelolaKategori() {
  const dialog = pastikanModalKategori();
  tampilkanDaftarKategori();
  dialog.showModal();
}

/* ------------------------------------------------------------------ */
/* Halaman: Pengaturan                                                 */
/* ------------------------------------------------------------------ */

function renderSettings() {
  const kategori = getCategories();

  const daftar = (tipe) => {
    const isi = kategori.filter((k) => k.type === tipe);
    return `
      <div>
        <h3 class="px-1 pb-2 text-xs font-medium tracking-wide text-[var(--text-muted)]">${LABEL_TIPE[tipe]}</h3>
        ${isi.length ? `
          <ul class="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)]">
            ${isi.map((k) => `
              <li class="flex items-center gap-3 px-4 py-2.5">
                ${chipKategori(k)}
                <span class="truncate text-sm">${esc(k.name)}</span>
              </li>
            `).join('')}
          </ul>
        ` : '<p class="rounded-xl border border-dashed border-[var(--border)] px-4 py-4 text-sm text-[var(--text-muted)]">Belum ada kategori.</p>'}
      </div>
    `;
  };

  appEl.innerHTML = `
    <div class="space-y-4">
      <section class="card page">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-medium">Kategori</h2>
            <p class="mt-0.5 text-xs text-[var(--text-muted)]">Dipakai di form transaksi, filter, dan grafik.</p>
          </div>
          <button type="button" id="btn-kelola-kategori" class="btn btn-ghost">
            <i data-lucide="settings-2" class="w-4 h-4"></i>Kelola Kategori
          </button>
        </div>
        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          ${daftar('income')}
          ${daftar('expense')}
        </div>
      </section>
    </div>
  `;

  document.getElementById('btn-kelola-kategori').addEventListener('click', bukaKelolaKategori);
}

/* ------------------------------------------------------------------ */
/* Render halaman                                                      */
/* ------------------------------------------------------------------ */

// Halaman yang sudah punya konten; sisanya masih placeholder.
const HALAMAN = {
  dashboard: renderDashboard,
  transactions: renderTransactions,
  budgets: renderBudgets,
  reports: renderReports,
  settings: renderSettings,
};

// Render halaman sesuai hash.
function render() {
  const path = routeSekarang();
  const item = ROUTES.find((route) => route.path === path);

  // Hash kosong atau tidak dikenal: arahkan ke Dashboard.
  if (!item) {
    location.replace('#/dashboard');
    return;
  }

  titleEl.textContent = item.label;
  document.title = `${item.label} · Catatan Keuangan`;

  hapusGrafik();

  const isiHalaman = HALAMAN[path];
  if (isiHalaman) {
    isiHalaman();
  } else {
    appEl.innerHTML = `
      <section class="card page">
        <h2 class="text-base font-medium">Halaman ${item.label}</h2>
        <p class="mt-1 text-sm text-[var(--text-muted)]">Konten akan diisi pada tahap berikutnya.</p>
      </section>
    `;
  }

  tandaiAktif(path);
  lucide.createIcons();
}

document.addEventListener('DOMContentLoaded', () => {
  initStorage();
  renderNav();
  // getTheme() null = pengguna belum memilih; pakai tema yang sudah dipasang skrip inline.
  terapkanTema(getTheme() ?? temaAktif());
  render();
});

window.addEventListener('hashchange', render);

// Data atau tema berubah dari tab lain: gambar ulang supaya grafik ikut segar.
window.addEventListener('storage', (event) => {
  if (event.key === KUNCI.theme) terapkanTema(getTheme() ?? temaAktif());
  if (event.key === null || event.key.startsWith(STORAGE_PREFIX)) render();
});
