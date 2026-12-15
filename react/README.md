# JIMUN React

Frontend JIMUN memakai Vite+, React Router Framework Mode, Tailwind CSS, dan shadcn/ui. Di monorepo ini, `react/` dan `laravel/` memiliki dependensi dan lockfile pnpm masing-masing. Jalankan perintah di bawah dari `react/` dengan Node.js 24 dan pnpm 12.18.0.

## Development

```bash
pnpm install --frozen-lockfile
pnpm dev
```

React berjalan di `http://localhost:5174` secara default. Jalankan `php artisan serve` dari `laravel/` saat mengerjakan integrasi API. Vite meneruskan request `/api/*` ke `http://127.0.0.1:8000`. Untuk mengganti alamat Laravel, salin `.env.example` ke `.env` di `react/` dan ubah `LARAVEL_API_ORIGIN`.

Rute React Router berada di `app/routes/` dan didaftarkan di `app/routes.ts`. Konfigurasi shadcn ada di `components.json`, dan komponen UI ada di `app/components/ui/`.

## Build dan SSR

```bash
pnpm typecheck
pnpm build
pnpm start
```

Server SSR berjalan di `http://localhost:3000` secara default. Untuk deployment dengan request `/api/*` dari browser, atur reverse proxy pada domain frontend agar path tersebut menuju Laravel.

Dari root monorepo, gunakan `react/` sebagai konteks build Docker.

```bash
docker build -t jimun-react ./react
docker run --rm -p 3000:3000 jimun-react
```
