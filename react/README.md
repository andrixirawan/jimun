# JIMUN React

Frontend JIMUN memakai Vite+, React Router Framework Mode, Tailwind CSS, dan shadcn/ui. Di monorepo ini, `react/` dan `laravel/` memiliki dependensi dan lockfile pnpm masing-masing. Jalankan perintah di bawah dari `react/` dengan Node.js 24 dan pnpm 12.18.0.

## Development

```bash
pnpm install --frozen-lockfile
pnpm dev
```

React berjalan di `http://localhost:5174` secara default. Jalankan `php artisan serve` dari `laravel/`. Alur login memakai `VITE_LARAVEL_URL`, dengan default `http://localhost:8000` saat development. Gunakan hostname yang sama untuk kedua aplikasi agar cookie sesi bisa dipakai. `LARAVEL_API_ORIGIN` mengatur target proxy `/api/*` Vite saat development.

Rute React Router berada di `app/routes/` dan didaftarkan di `app/routes.ts`. Konfigurasi shadcn ada di `components.json`, dan komponen UI ada di `app/components/ui/`.

## Build dan SSR

```bash
pnpm typecheck
pnpm build
pnpm start
```

Server SSR berjalan di `http://localhost:3000` secara default. Untuk build production lokal, set `VITE_LARAVEL_URL` di `react/.env.production` sebelum menjalankan `pnpm build`. Di Vercel, simpan variabel yang sama pada environment Production dan lakukan redeploy agar nilai baru masuk ke bundle.

React production berjalan di `https://app.shendro.cloud` pada Vercel dengan `VITE_LARAVEL_URL=https://jimun.shendro.cloud`. Konfigurasi domain, redirect login, dan cookie Sanctum tercatat di [AGENTS.md](../AGENTS.md).

Dari root monorepo, gunakan `react/` sebagai konteks build Docker.

```bash
docker build -t jimun-react ./react
docker run --rm -p 3000:3000 jimun-react
```
