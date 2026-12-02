# Dayflow — Daily Planner Mobile Web App

Web app to-do list harian bergaya mobile-first yang terintegrasi dengan **Google Classroom** dan **Google Calendar**, dioptimalkan agar sangat ringan di perangkat mobile.

## Optimasi Mobile (Tanpa Beban Framework)
- **Zero-dependency Vanilla ES Modules**: Total ukuran seluruh kode aplikasi sangat kecil (~65 KB tanpa gambar/font eksternal), sehingga proses parse dan startup berlangsung instan di HP.
- **Pure CSS Atmospheric Hero Card**: Menggunakan gradasi radial CSS tanpa `backdrop-filter` atau gambar bitmap berat agar scrolling tetap mulus 60/120fps.
- **Lazy Google Identity Loading**: Script OAuth Google hanya dimuat ketika Anda menekan **Connect Google / Sync**, tidak menghambat loading awal.
- **Offline-first PWA**: Service Worker (`sw.js`) + `localStorage` membuat aplikasi langsung terbuka dalam kondisi offline dan dapat dipasang ke Home Screen HP (`Add to Home Screen`).
- **Hemat Baterai**: Focus timer menghitung selisih timestamp (`Date.now()`) dan otomatis menjeda update DOM saat tab berada di background.

## Fitur Utama
1. **Today**: Hero focus card prioritas tertinggi (`Start focus`, `Done`, `Skip`), daftar tugas terlewat (`OVERDUE` + `Move to today`), serta pengelompokan `Morning`, `Afternoon`, `Evening`, `Anytime`.
2. **Schedule & Month**: Strip minggu 7 hari dengan indikator titik tugas, kartu blok aktif `NOW` + progress bar, penanda garis `now HH:MM` kronologis, deteksi jadwal bentrok (`overlap`), serta tampilan kalender bulanan (`Month`).
3. **Classroom**: Filter tugas Classroom (`Pending`, `This Week`, `Missing`, `Turned In`), filter per mata kuliah, tombol 1-tap `Plan today`, `+ Calendar`, dan tautan langsung ke Classroom.
4. **Jadwal Kuliah**: Tambah jadwal mata kuliah berulang mingguan, ruang, dosen, deteksi bentrok, dan ringkasan kelas berikutnya.\n5. **Notifikasi**: Pengingat jadwal kuliah dan tenggat tugas, pusat notifikasi, serta pengaturan jeda pengingat dan izin notifikasi browser. Pengingat otomatis berjalan saat aplikasi terbuka; browser dapat membatasi proses ketika aplikasi ditutup.\n6. **Sync & App**: Koneksi Google OAuth 2.0 langsung dari browser, filter kelas/kalender, bahasa **EN / ID**, ekspor/impor JSON, dan instalasi PWA.

## Cara Menjalankan di Lokal & HP
Karena menggunakan ES Modules dan Service Worker, buka folder ini melalui HTTP server lokal (bukan `file://`):

```powershell
# Opsi 1 (Python)
cd C:\Users\USER\.gemini\antigravity\scratch\dayflow-planner
python -m http.server 8080
```

Atau host gratis secara instan di **GitHub Pages**, **Cloudflare Pages**, **Vercel**, atau **Netlify** (cukup upload folder ini sebagai static site, tanpa build step!) agar bisa dibuka dari browser HP melalui HTTPS dan dipasang sebagai PWA.

## Cara Menghubungkan Google Classroom & Google Calendar
1. Buka [Google Cloud Console](https://console.cloud.google.com/) dan buat project baru.
2. Di **APIs & Services → Library**, aktifkan **Google Classroom API** dan **Google Calendar API**.
3. Atur **OAuth Consent Screen** (tipe *External*) lalu tambahkan email Gmail Anda ke daftar **Test Users**.
4. Buat **Credentials → Create Credentials → OAuth client ID → Web application**.
5. Masukkan origin aplikasi Anda ke **Authorized JavaScript origins** (misalnya `http://localhost:8080` atau URL HTTPS tempat Anda menghosting aplikasi).
6. Salin **Client ID** (`...apps.googleusercontent.com`), buka tab **Sync & App** di dalam aplikasi, tempelkan Client ID, lalu tekan **Save ID** dan **Connect Google**.
