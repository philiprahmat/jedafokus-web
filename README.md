# JedaFokus — Catat Gangguan & Atur Jeda Pemulihan Fokus

Aplikasi web *mobile-first* ringan berbasis HTML, CSS, dan JavaScript murni untuk mencatat gangguan saat belajar, mengerjakan tugas, atau *coding*, mengatur waktu jeda pemulihan sebelum melanjutkan fokus, dan memantau ringkasan harian tanpa login, database, atau *backend*.

## Live Demo
Buka langsung di browser:
`https://philiprahmat.github.io/jedafokus-web/`

## Fitur Utama
- **Kontrol Sesi Fokus:** Input topik/aktivitas opsional, pilih target durasi (25, 45, 60 menit) atau mode bebas (*stopwatch* naik), serta kontrol **Mulai**, **Jeda / Lanjut**, **Selesai Sesi**, dan **Reset**.
- **Pencatat Gangguan & Jeda Pemulihan:** Catat gangguan secara cepat saat sesi berlangsung (*Notifikasi / Chat*, *Pindah Tab / Medsos*, *Keperluan Mendadak*, atau alasan singkat) lengkap dengan mode **Jeda Pemulihan** (1, 2, atau 3 menit) dan opsi **Lewati / Lanjut Fokus**.
- **Ringkasan Harian, Insight & Riwayat Sesi:** Pantau total menit fokus, total sesi, total gangguan, kategori gangguan terbanyak, saran singkat berbasis data lokal, serta daftar riwayat sesi hari ini (dengan opsi hapus per sesi).
- **Penyimpanan Lokal, Salin Ringkasan & Salin Link:**
  - Data tersimpan otomatis di `localStorage` browser dengan opsi **Reset Semua Data**.
  - **Salin Ringkasan:** Menyalin rekap sesi/gangguan dalam format teks rapi.
  - **Salin Link:** Menyimpan data/ringkasan ke URL hash (`#data=...`) sehingga dapat dibuka kembali secara *client-side* tanpa server.

## Teknologi yang Digunakan
- HTML5
- CSS3 (*Mobile-First*)
- JavaScript (*Vanilla JS*)
- Browser `localStorage` & URL Hash (`#data=...`)
- GitHub Pages

## Catatan Penggunaan & Privasi
- Seluruh pemrosesan dan penyimpanan data berjalan di sisi klien (*browser*) tanpa *backend*.
- Hindari memasukkan informasi sensitif pada catatan atau tautan yang dibagikan.

## Menjalankan Secara Lokal
1. *Clone* repositori:
   ```bash
   git clone [https://github.com/philiprahmat/jedafokus-web.git](https://github.com/philiprahmat/jedafokus-web.git)
