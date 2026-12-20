# Browser Games

Single-file games that run in any browser. Open the HTML file directly; there's no build step or server.

## Tic-Tac-Toe (`index.html`)

- Play against the computer (Easy or Unbeatable minimax AI) or a friend on the same device
- Running score with draws; the starting player alternates each round
- Keyboard play: keys 1–9 in numpad layout, `N` for a new round
- Light and dark themes follow your system setting

## Ludo (`ludo.html`)

- 2–4 players; each seat (Red, Green, Yellow, Blue) can be a human, the computer, or empty
- Classic rules: roll a 6 to leave the yard, a 6, capture or token reaching home earns another roll,
  three 6s in a row forfeits the turn, start squares and stars are safe, exact roll needed to finish
- Tokens step square by square; stacked tokens fan out on shared squares
- Keyboard: Space rolls, Tab cycles through playable tokens, Enter moves one

## Arsip Nota Kendaraan dan Support (`nota.html`)

Aplikasi pencatatan dan arsip foto nota parkir, bensin, dan support. Jika dibuka langsung, semua data (termasuk foto) disimpan di perangkat lewat IndexedDB, tanpa server dan tanpa akun.

- Foto nota langsung dari kamera HP atau pilih dari galeri; foto otomatis dikompres agar hemat ruang tetapi tetap terbaca
- Catat tanggal, jam, nominal, lokasi/SPBU, plat nomor, metode pembayaran, dan catatan
- Setiap nota punya kolom **Nama yang berhak atas nota**
- Khusus support: **jenis support** dan **tujuan/penerima**
- Khusus bensin: jenis BBM, liter (harga per liter dihitung otomatis), dan odometer
- Ringkasan total per bulan, dipisah parkir vs bensin (plus total liter)
- Filter per jenis, per bulan, dan pencarian teks; daftar dikelompokkan per hari
- Lihat foto layar penuh, unduh foto, ubah, atau hapus nota
- Ekspor CSV sesuai filter (untuk laporan/reimburse) serta cadangan & pemulihan lengkap (.json berisi foto)
- **Versi Google Sheet:** file yang sama bisa dipasang sebagai aplikasi web Apps Script. Data nota masuk ke Google Sheet
  dan fotonya ke Google Drive, sehingga tersinkron di semua perangkat. Panduan pasang ada di [`apps-script/README.md`](apps-script/README.md).
- **Baca nota dengan AI (versi Google Sheet, opsional):** foto nota dibaca Claude dan formulir terisi otomatis; hasilnya tetap diperiksa sebelum disimpan.
