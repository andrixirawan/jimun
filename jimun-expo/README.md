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

Pilih **Masuk atau daftar** untuk membuka Laravel di browser sistem. Setelah masuk, pilih **Continue** dan **Open JIMUN Expo** untuk kembali ke aplikasi. **Lupa kata sandi** membuka halaman pemulihan Laravel. Tautan di email membuka formulir reset di browser. Jika browser masih memakai akun lain, mulai dari **Masuk atau daftar** lalu pilih **Use a different account** untuk kembali ke halaman login dan pemulihan.

Laravel mengirim tautan reset dan verifikasi melalui konfigurasi mail server. Untuk production, isi SMTP di cPanel. Login email dan kata sandi langsung tersedia. Tombol Google muncul setelah kredensial Google diisi di Laravel.

Untuk development Android, `pnpm android` menjalankan build native yang mendaftarkan skema `jimunexpo://`. Gunakan `EXPO_PUBLIC_LARAVEL_URL` di `.env.local` jika backend berada di lokasi lain. Emulator Android memakai `http://10.0.2.2:8000` secara default dan perangkat fisik bisa memakai URL HTTPS yang dapat dijangkau.

## APK Android ARM64

Pastikan `JAVA_HOME` dan `ANDROID_HOME` menunjuk ke JDK dan Android SDK, lalu jalankan dari `jimun-expo/`.

```bash
pnpm android:apk
```

Hasilnya ada di `android/app/build/outputs/apk/release/app-release.apk`. APK memakai `arm64-v8a`, memuat bundle JavaScript, dan memakai debug key bawaan Gradle untuk pengujian lokal.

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
