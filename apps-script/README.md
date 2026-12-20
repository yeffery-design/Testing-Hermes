# Arsip Nota Kendaraan dan Support — versi Google Sheet (Apps Script)

`nota.html` di root repo adalah aplikasinya. Jika dibuka langsung di browser, data tersimpan di perangkat.
Jika disajikan oleh Apps Script, aplikasi otomatis beralih ke mode **Google Sheet**:

- Setiap nota menjadi satu baris di sheet **Nota** (tanggal, jam, jenis Parkir/Bensin/Support, nominal, yang berhak,
  jenis support, tujuan/penerima, lokasi/SPBU, BBM, liter, harga/liter, odometer, plat, pembayaran, catatan,
  tautan foto, dibuat/diubah).
- Foto nota disimpan di Google Drive, folder **Arsip Nota - Foto/2026-11/…**, bersifat privat (tidak dibagikan).
  Kolom **Foto** berisi tautan *Lihat foto* ke file tersebut.
- Sheet **Rekap** berisi total per bulan, dipisah Bensin, Parkir, dan Support.
- Baris yang Anda ketik manual di sheet juga muncul di aplikasi (ID dibuat otomatis).

## File

| File di repo | Nama file di editor Apps Script |
|---|---|
| `apps-script/Code.gs` | `Code.gs` |
| `nota.html` (root repo) | `nota` (file HTML, tanpa `.html`) |
| `apps-script/appsscript.json` | `appsscript.json` (opsional, zona waktu skrip Asia/Makassar) |

## Cara pasang (±5 menit)

1. Buat Google Sheet baru (buka `sheets.new`), beri nama misalnya *Arsip Nota Kendaraan*.
2. Menu **Ekstensi → Apps Script**.
3. Hapus isi `Code.gs`, lalu tempel seluruh isi `apps-script/Code.gs`.
4. Klik **+ → HTML**, beri nama **`nota`**, hapus isinya, lalu tempel seluruh isi `nota.html`.
5. (Opsional) **Setelan proyek** (ikon roda gigi) → centang *Tampilkan file manifes "appsscript.json"*,
   lalu ganti isinya dengan `apps-script/appsscript.json`.
6. Simpan (Ctrl+S). Pilih fungsi **`setup`** di toolbar lalu klik **Jalankan**.
   Izinkan akses ke Spreadsheet dan Drive. Jika muncul *"Google belum memverifikasi aplikasi ini"*,
   klik **Lanjutan → Buka … (tidak aman)** — itu normal untuk skrip milik Anda sendiri.
   Sheet **Nota**, **Rekap**, dan folder foto di Drive akan dibuat, dan zona waktu spreadsheet
   diatur ke **Asia/Makassar (WITA, UTC+8)**. Untuk zona lain, ubah `TIME_ZONE` di awal `Code.gs`
   (misalnya `Asia/Jakarta` atau `Asia/Jayapura`) lalu jalankan `setup` lagi.
7. **Terapkan → Deployment baru → jenis: Aplikasi web**
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Hanya saya sendiri**
   
   Klik **Terapkan**, lalu salin URL yang berakhiran `/exec`.
8. Buka URL itu di HP (login dengan akun Google yang sama), lalu pilih **Tambahkan ke layar utama**
   agar terasa seperti aplikasi.

Setelah sheet dimuat ulang, muncul juga menu **Arsip Nota → Buka aplikasi** di spreadsheet.

## Memindahkan data dari versi perangkat

Di versi yang dibuka langsung (data di perangkat): menu ⋮ → **Unduh cadangan lengkap**.
Lalu di versi Google Sheet: menu ⋮ → **Pulihkan dari cadangan**, dan pilih file tadi. Nota beserta
fotonya akan diunggah ke Sheet dan Drive.

## Memperbarui kode

Setelah mengganti isi `Code.gs` atau `nota`: **Terapkan → Kelola deployment → ✏️ Edit →
Versi: Versi baru → Terapkan**. URL `/exec` tetap sama.

## Catatan

- **Privasi:** dengan *Jalankan sebagai: Saya*, siapa pun yang punya akses ke aplikasi web bisa menulis ke
  sheet Anda. Biarkan akses **Hanya saya sendiri**. Untuk dipakai bersama (keluarga/tim), bagikan
  spreadsheet dan folder foto ke mereka (Editor), jalankan `setup` sekali sebagai pemilik, lalu deploy
  dengan *Jalankan sebagai: Pengguna yang mengakses aplikasi web* dan akses *Siapa saja yang memiliki
  Akun Google*.
- Aplikasi hanya bisa mengambil foto dari folder **Arsip Nota - Foto**, bukan file Drive lain.
- Menghapus nota atau mengganti foto memindahkan foto lama ke **Sampah** Drive (masih bisa dipulihkan
  selama 30 hari).
- Kolom **Thumbnail** dan **Foto ID** disembunyikan. Jangan dihapus: aplikasi memakainya untuk pratinjau dan foto.
  Urutan kolom boleh diubah dan kolom tambahan boleh ditambahkan; aplikasi membaca kolom berdasarkan judulnya.

## Jika `setup` gagal

`setup` mencatat setiap langkahnya (1/4 sampai 4/4) di **Log eksekusi**, jadi terlihat di langkah mana error terjadi.

- **"An unknown error has occurred, please try again later."** tanpa nomor baris berarti error terjadi di sisi
  Google, bukan di kode. Penyebab paling umum adalah login dengan **beberapa akun Google sekaligus** di browser
  yang sama. Buka spreadsheet di jendela Incognito/Private dan login hanya dengan satu akun, lalu jalankan lagi.
  Bisa juga gangguan sementara: tunggu beberapa menit dan coba lagi.
- Jalankan fungsi **`cekKoneksi`** untuk menguji izin Spreadsheet dan Drive saja, tanpa membuat apa pun.

## Memperbarui dari versi sebelumnya

Ganti isi `Code.gs` dan file HTML `nota`, lalu terapkan versi baru (lihat *Memperbarui kode*).
Kolom baru **Yang Berhak**, **Jenis Support**, dan **Tujuan/Penerima** otomatis ditambahkan di ujung kanan
sheet **Nota** saat nota pertama dimuat atau disimpan; data lama tidak berubah. Nota lama tetap tampil,
dengan kolom *Yang Berhak* kosong sampai Anda mengisinya (bisa langsung diketik di sheet).

## Baca nota otomatis dengan AI (opsional)

Setelah Anda memotret atau memilih foto nota, AI (Claude) membaca isinya dan mengisi formulir:
jenis nota, tanggal, jam, nominal, lokasi/SPBU, cara bayar, serta jenis BBM, liter, odometer, dan plat bila tercetak.
Isian yang sudah Anda ketik tidak ditimpa. Isian hasil AI diberi bingkai ungu dan **selalu perlu diperiksa**
sebelum menekan Simpan. Tombol **✨ Baca AI** pada foto membaca ulang dan menimpa isian.
Nama yang berhak atas nota tidak diisi AI.

**Cara mengaktifkan**
1. Buat kunci API di <https://console.anthropic.com> (menu API keys) dan isi saldo kreditnya. Akun Claude.ai
   biasa tidak otomatis memiliki akses API.
2. Di spreadsheet: menu **Arsip Nota → Atur kunci AI** lalu tempel kunci (diawali `sk-ant-`).
   Cara lain: Editor Apps Script → **Setelan proyek → Properti skrip → Tambah** dengan nama `ANTHROPIC_API_KEY`.
3. Jalankan fungsi **`cekAI`** sekali dari editor. Google akan meminta izin baru
   (*menyambungkan ke layanan eksternal*): izinkan.
4. Terapkan versi baru (**Terapkan → Kelola deployment → Edit → Versi baru**) dan buka ulang aplikasinya.

Kunci hanya tersimpan di Properti Skrip dan tidak pernah dikirim ke browser.

**Biaya dan model.** Bawaannya `claude-opus-5-5` (±$0,01 atau sekitar Rp150–200 per foto nota; periksa harga terbaru di
console.anthropic.com). Untuk lebih hemat, tambahkan properti skrip `AI_MODEL` dengan nilai `claude-haiku-5-5`
(jauh lebih murah, tetapi tulisan buram lebih sering salah baca).

**Privasi.** Foto yang dibaca AI dikirim ke API Anthropic, hanya saat Anda memilih foto atau menekan ✨ Baca AI.
Jangan aktifkan jika nota berisi data yang tidak boleh keluar dari Google.

Fitur ini hanya ada di versi Google Sheet. Versi yang dibuka langsung di browser tidak memilikinya, karena
kunci API tidak aman disimpan di browser.
