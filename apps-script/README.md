# Menyambungkan Absensi Lapangan ke Google Sheet

Dilakukan **sekali saja** oleh admin/atasan. Waktu: ± 5 menit.

## 1. Pasang skrip

1. Buat Google Sheet baru, misalnya **"Absensi Lapangan 2026"**.
2. Menu **Ekstensi → Apps Script**.
3. Hapus semua isi `Code.gs`, lalu tempel seluruh isi file [`Code.gs`](Code.gs).
4. Ganti baris ini dengan kode rahasia buatan Anda sendiri:
   ```js
   const KODE_AKSES = 'ganti-dengan-kode-rahasia';
   ```
5. Klik ikon **+** di samping *File* → **HTML**, beri nama **`index`** (tanpa .html).
   Hapus isinya, lalu tempel **seluruh isi `absensi.html`**.
6. Klik **Simpan** (ikon disket).
7. Kembali ke `Code.gs`. Di menu pilihan fungsi, pilih **`setup`** → **Jalankan**. Google akan meminta izin:
   *Tinjau izin → pilih akun → Lanjutan → Buka (tidak aman) → Izinkan.*
   Ini wajar untuk skrip buatan sendiri. Izin dipakai untuk menulis ke Sheet dan menyimpan foto ke Drive.
   Setelah itu muncul tab **Absensi** di Sheet dan folder **Foto Absensi Lapangan** di Drive.

## 2. Terbitkan sebagai Web App

1. Klik **Terapkan → Deployment baru**.
2. Ikon roda gigi → **Aplikasi web**.
3. **Jalankan sebagai:** *Saya* · **Yang memiliki akses:** *Siapa saja*.
4. **Terapkan**, lalu salin **URL aplikasi web** (berakhiran `/exec`).

> Kalau nanti skrip diubah, pakai **Terapkan → Kelola deployment → Edit → Versi baru**
> supaya URL-nya tetap sama.

## 3. Bagikan ke petugas

Kirim **URL Web App** itu ke semua petugas lewat WhatsApp. Selesai.

Membuka URL tersebut langsung menampilkan aplikasi absensi yang **sudah tersambung** ke Sheet ini,
tanpa perlu mengisi URL atau kode akses. Sarankan petugas menambahkannya ke layar utama
(Chrome: menu ⋮ → *Tambahkan ke layar utama*).

Saat pertama kali check-in, browser akan meminta izin **lokasi**; petugas harus menekan **Izinkan**.

> Setiap kali `index` atau `Code.gs` diubah, terbitkan ulang lewat
> **Terapkan → Kelola deployment → Edit (ikon pensil) → Versi: Versi baru → Terapkan**.
> Tanpa ini petugas tetap melihat versi lama.

### Alternatif: aplikasi di-host di tempat lain

`absensi.html` juga bisa di-host sendiri (mis. GitHub Pages). Di aplikasi, buka
**Profil → Google Sheet**, tempel URL Web App dan kode akses → **Simpan & tes koneksi**, lalu
**Salin link untuk petugas** (URL dan kode akses ikut di link itu).

## Isi Sheet

Satu baris per kunjungan. Baris muncul saat **check-in** dengan status *Berlangsung*,
lalu diperbarui saat **check-out** (jam keluar, durasi, hasil, lokasi keluar, jarak).

Kolom: ID, Tanggal, Nama, ID Karyawan, Jabatan, Area, Klien / Lokasi, Keperluan, Jam Masuk,
Jam Keluar, Durasi (menit), Status, Hasil, Catatan Masuk/Keluar, Lokasi Masuk/Keluar (link Google Maps),
Akurasi GPS, Jarak Masuk-Keluar (m), Foto Masuk/Keluar (link Drive), Terakhir Diperbarui.

Tips untuk rekap: **Sisipkan → Tabel pivot**, dengan baris = Nama dan nilai = COUNTA(ID) dan SUM(Durasi).

## Catatan

- Jika sinyal hilang, data disimpan di HP dan dikirim otomatis saat online kembali
  (atau lewat tombol **Kirim sekarang**).
- Foto hanya bisa dibuka oleh pemilik Sheet/Drive dan orang yang diberi akses ke folder foto.
- Saat dibuka dari URL Web App, tombol ekspor CSV dan cadangan JSON disembunyikan karena
  data sudah ada di Sheet (unduh dari Sheet: *File → Download*).
- Riwayat di HP disimpan per perangkat/browser; data lengkap semua petugas ada di Sheet.
- Siapa pun yang memegang URL Web App bisa mengisi absensi, jadi bagikan hanya ke petugas.
- Kode akses (untuk mode alternatif) mencegah orang luar mengirim data palsu. Jika kode bocor, ganti `KODE_AKSES`,
  terbitkan versi baru, lalu bagikan ulang link ke petugas.
