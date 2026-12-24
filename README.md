# Web app

Pencatat keuangan pribadi: HTML, Tailwind CDN, JavaScript vanilla, data di localStorage.

## Struktur

- `index.html` — layout (sidebar desktop, bottom nav mobile) dan pemuatan CDN
- `css/style.css` — status menu aktif
- `js/utils.js` — `formatRupiah`, `formatTanggal`, `generateId`
- `js/storage.js` — inisialisasi localStorage dan CRUD transaksi/kategori
- `js/app.js` — routing hash (`#/dashboard`, `#/transactions`, ...) dan render halaman

## Cara menjalankan

Buka `index.html` di browser, atau jalankan server statis dari folder ini:

```
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000`.
