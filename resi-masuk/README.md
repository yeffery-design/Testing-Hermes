# Rekam Resi Barang Masuk (Apps Script + Gemini)

Foto resi → Gemini membaca isinya → data bisa dikoreksi → tersimpan di Google Sheet (foto di Google Drive).

## Cara pasang
1. Buka https://script.google.com → **New project**.
2. Salin isi `Code.gs`, buat file HTML bernama `index` (isi dari `index.html`).
   Aktifkan *Project Settings → Show "appsscript.json"* lalu salin `appsscript.json`.
3. Buat API key Gemini di https://aistudio.google.com/apikey.
4. **Project Settings → Script Properties** → tambah:
   - `GEMINI_API_KEY` = key Anda
   - (opsional) `GEMINI_MODEL` = mis. `gemini-2.5-flash` (default)
   - (opsional) `SPREADSHEET_ID` = ID sheet yang sudah ada; jika kosong, `setup()` membuat sheet baru.
5. Jalankan fungsi `setup()` sekali dan beri izin. Lihat Logs untuk link Spreadsheet.
6. **Deploy → New deployment → Web app** (Execute as: Me). Buka URL-nya di HP, lalu "Add to Home Screen".

## Fitur
- **Create**: foto resi → Gemini → koreksi → simpan (tab *Input*).
- **Read**: tab *Data* menampilkan 50 resi terbaru + pencarian di semua kolom.
- **Update**: tombol *Edit* pada tiap resi mengubah data di sheet (foto & pencatat tidak berubah).
- **Delete**: tombol *Hapus* (dengan konfirmasi) menghapus baris; foto dipindah ke Trash Drive (bisa dipulihkan 30 hari).
- Tiap baris punya kolom **ID** (otomatis) sebagai kunci; jangan dihapus/diubah manual. Baris lama tanpa ID diisi otomatis.

## Kolom di sheet "Resi Masuk"
Timestamp, Tanggal Terima, Ekspedisi, No Resi, Pengirim, Penerima, No Telp Penerima,
Alamat Tujuan, Isi Barang, Jumlah Koli, Berat (kg), Catatan, Link Foto, Dicatat Oleh, ID.

## Catatan
- Deteksi duplikat berdasarkan No Resi (peringatan sebelum menyimpan).
- Foto diperkecil di browser (maks 1600 px) sebelum dikirim ke Gemini.
- Akses web app default `MYSELF` (hanya Anda). Untuk tim, ubah `access` di `appsscript.json` ke `DOMAIN`
  (satu organisasi Workspace) atau `ANYONE` (siapa pun dengan link bisa mencatat resi — gunakan dengan hati-hati).
