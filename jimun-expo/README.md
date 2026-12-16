# JIMUN Expo

This [Expo](https://expo.dev) app lives in `jimun-expo/` alongside `laravel/` and `react/`. Each app has its own dependencies and pnpm lockfile.

## Get started

Use Node.js 24 and pnpm 12.18.0. Run these commands from `jimun-expo/`.

1. Install dependencies

   ```bash
   pnpm install --frozen-lockfile
   ```

2. Start the app

   ```bash
   pnpm start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

Production builds use `https://jimun.shendro.cloud` for the Laravel API and `https://app.shendro.cloud` for the web link. See the production variables in [AGENTS.md](../AGENTS.md).

## Autentikasi

Di Android, **Masuk dengan Google** menampilkan pemilih akun dari Google Play Services. Laravel memverifikasi akun Google, menerapkan aturan penautan akun, dan meminta kode autentikator atau kode pemulihan di aplikasi apabila akun memakai 2FA.

1. Deploy perubahan Laravel dan isi `GOOGLE_CLIENT_ID` dengan OAuth client bertipe **Web application**. Laravel memberikan ID publik itu ke Expo saat login. Pengaturan `GOOGLE_CLIENT_SECRET` dan redirect tetap dipakai untuk login Google melalui browser.
2. Di proyek Google Cloud yang sama, daftarkan OAuth client bertipe **Android** untuk package `cloud.shendro.jimun` dengan SHA-1 dari sertifikat yang menandatangani build. Daftarkan sidik jari debug dan sidik jari Play App Signing sesuai distribusi.
3. Buat ulang build Android menggunakan `pnpm android` untuk pengujian lokal atau gunakan APK di bawah. Uji dengan akun Google pada perangkat atau emulator yang memiliki Google Play Services. Expo Go tidak memuat modul native untuk pemilih akun.

**Masuk di browser** membuka Laravel untuk masuk dengan email, kata sandi, atau passkey. Dari layar **Daftar**, pilih **Lanjutkan ke browser**, lalu **Daftar** di halaman Laravel. Pilih **Continue** dan **Open JIMUN Expo** untuk kembali ke aplikasi. Tombol **Lupa kata sandi?** membuka halaman pemulihan Laravel. Di iOS, masuk memakai pilihan browser.

Laravel mengirim tautan reset dan verifikasi melalui mail server. Untuk production, isi SMTP di cPanel. Setel `EXPO_PUBLIC_LARAVEL_URL` di `.env.local` untuk memakai backend lain. Emulator Android memakai `http://10.0.2.2:8000` secara default. Untuk perangkat fisik, gunakan URL HTTPS yang dapat dijangkau.

## APK Android ARM64

Pastikan `JAVA_HOME` dan `ANDROID_HOME` menunjuk ke JDK dan Android SDK, lalu jalankan dari `jimun-expo/`.

Untuk push Android, letakkan `google-services.json` untuk package `cloud.shendro.jimun` di direktori ini. Laravel cPanel memakai `QUEUE_CONNECTION=sync` dan `FCM_CREDENTIALS` berisi path absolut ke JSON service account dari proyek Firebase yang sama. Push perubahan nama berjalan setelah respons Laravel tanpa cron atau queue worker.

```bash
pnpm install --frozen-lockfile
pnpm exec expo prebuild --platform android --no-install
cd android
NODE_ENV=production ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --console=plain
```

Hasilnya ada di `android/app/build/outputs/apk/release/app-release.apk`, relatif terhadap `jimun-expo/`. APK memakai `arm64-v8a`, memuat bundle JavaScript, dan memakai debug key bawaan Gradle untuk pengujian lokal. Untuk menjalankan prebuild dan Gradle sekaligus, gunakan `pnpm android:apk` dari `jimun-expo/`.

Setelah memasang APK, masuk dan buka **Profil → Notifikasi push → Kirim tes notifikasi**. Layar menampilkan hasil registrasi token dan apakah tes diterima perangkat.

## GitHub Actions checks

```bash
pnpm lint
pnpm typecheck
pnpm build
```

`pnpm build` exports Android, iOS, and web bundles to `dist/`. Signed native builds are a separate step. [Expo Build documentation](https://docs.expo.dev/build/introduction/)

## Get a fresh project

When you're ready, run:

```bash
pnpm reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
