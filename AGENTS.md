# JIMUN

## Layanan production

| Aplikasi | Direktori | URL production | Hosting |
| --- | --- | --- | --- |
| Backend Laravel | `laravel/` | [jimun.shendro.cloud](https://jimun.shendro.cloud/) | cPanel |
| React Web | `react/` | [app.shendro.cloud](https://app.shendro.cloud/) | Vercel |
| React Native Expo | `jimun-expo/` | Dalam pengembangan | Expo |

## Konfigurasi environment

Nilai di bawah berlaku untuk production. Gunakan `.env.example` pada masing-masing aplikasi untuk development. Simpan APP_KEY, kredensial database, Google OAuth, dan SMTP di environment Laravel.

### Laravel di cPanel

Gunakan `laravel/.env.production` sebagai template untuk `.env` di root Laravel pada cPanel. Isi kredensial sesuai server dan pertahankan `APP_KEY` yang sudah dipakai. Setel document root cPanel ke `laravel/public`.

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://jimun.shendro.cloud
FRONTEND_URL=https://app.shendro.cloud
SANCTUM_STATEFUL_DOMAINS=app.shendro.cloud,jimun.shendro.cloud
CORS_ALLOWED_ORIGINS=https://app.shendro.cloud
SESSION_DOMAIN=.shendro.cloud
SESSION_SECURE_COOKIE=true
SESSION_SAME_SITE=lax
GOOGLE_REDIRECT_URI=https://jimun.shendro.cloud/auth/google/callback
```

React membuka halaman login Laravel di `jimun.shendro.cloud`. Setelah autentikasi, Laravel mengembalikan pengguna ke `app.shendro.cloud` melalui `FRONTEND_URL`. Kedua host memakai domain induk `shendro.cloud` agar sesi cookie Sanctum tersedia untuk React.

### React di Vercel

Tetapkan `app.shendro.cloud` sebagai domain proyek. Tambahkan nilai berikut pada environment **Production** di Vercel dan lakukan redeploy setelah perubahan. Untuk build production lokal, gunakan `react/.env.production`.

```dotenv
VITE_LARAVEL_URL=https://jimun.shendro.cloud
```

### Expo

Build production Expo memakai Laravel untuk API dan `app.shendro.cloud` sebagai tujuan tautan web. Gunakan nilai berikut di `jimun-expo/.env.production` atau environment build production.

```dotenv
EXPO_PUBLIC_LARAVEL_URL=https://jimun.shendro.cloud
EXPO_PUBLIC_WEB_URL=https://app.shendro.cloud
```
