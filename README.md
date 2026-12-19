# JedaFokus — Catat Gangguan & Atur Jeda Pemulihan Fokus

Aplikasi web *mobile-first* ringan untuk mencatat gangguan saat belajar, mengerjakan tugas, atau *coding*, memantau waktu jeda pemulihan sebelum kembali fokus, dan melihat ringkasan harian tanpa perlu login, database, atau backend.

## Live Demo
Buka langsung di browser:
`https://philiprahmat.github.io/jedafokus-web/`

## Fitur Utama (MVP)
- **Kontrol Sesi Fokus:** Input topik/aktivitas singkat (opsional), pilih durasi target fokus (misalnya 25, 45, atau 60 menit) atau mode bebas, lalu gunakan tombol **Mulai**, **Jeda / Selesai Sesi**, dan **Reset**.
- **Pencatat Gangguan & Jeda Pemulihan:** Catat gangguan secara cepat saat sesi berlangsung (seperti *Notifikasi / Chat*, *Pindah Tab / Medsos*, *Keperluan Lain*, atau catatan singkat) lengkap dengan indikator waktu jeda pemulihan sebelum melanjutkan fokus.
- **Ringkasan Harian & Penyimpanan Lokal:** Pantau total menit fokus hari ini, jumlah gangguan, dan riwayat sesi/gangguan terbaru yang tersimpan otomatis di `localStorage` browser (serta opsi reset riwayat).

## Teknologi yang Digunakan
- HTML5
- CSS3 (*Mobile-First*)
- JavaScript (*Vanilla JS*)
- Browser `localStorage`
- GitHub Pages

## Catatan Penggunaan & Privasi
- Seluruh pencatatan sesi, gangguan, dan penyimpanan data berjalan di sisi klien (*browser*) tanpa server/backend.
- Riwayat tersimpan di `localStorage` perangkat/browser yang sedang digunakan.

## Menjalankan Secara Lokal
1. *Clone* repositori:
   ```bash
   git clone [https://github.com/philiprahmat/jedafokus-web.git](https://github.com/philiprahmat/jedafokus-web.git)
