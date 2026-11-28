/**
 * Absensi Lapangan — penerima data ke Google Sheet.
 *
 * Cara pasang (sekali saja, oleh admin/atasan):
 *  1. Buat Google Sheet baru → menu Ekstensi → Apps Script.
 *  2. Hapus isi Code.gs, tempel seluruh file ini, lalu ganti KODE_AKSES di bawah.
 *  3. Tambah file HTML (ikon + → HTML) bernama `index`, tempel seluruh isi absensi.html.
 *  4. Pilih fungsi `setup` → Jalankan → izinkan akses (Sheets + Drive).
 *  5. Terapkan → Deployment baru → jenis "Aplikasi web":
 *       Jalankan sebagai: Saya   ·   Yang memiliki akses: Siapa saja
 *  6. Bagikan URL Web App (berakhiran /exec) ke petugas. Membuka URL itu langsung
 *     menampilkan aplikasi absensi yang sudah tersambung ke Sheet ini.
 *
 * absensi.html yang di-host di tempat lain (mis. GitHub Pages) tetap bisa mengirim
 * ke URL yang sama lewat POST dengan KODE_AKSES.
 *
 * Setiap kunjungan menjadi satu baris (dicari berdasarkan ID), jadi check-in langsung
 * muncul dengan status "Berlangsung" lalu diperbarui saat check-out.
 */

const KODE_AKSES = 'ganti-dengan-kode-rahasia';
const SHEET_NAME = 'Absensi';
const PHOTO_FOLDER = 'Foto Absensi Lapangan';

const HEADERS = [
  'ID', 'Tanggal', 'Nama', 'ID Karyawan', 'Jabatan', 'Area', 'Klien / Lokasi', 'Keperluan',
  'Jam Masuk', 'Jam Keluar', 'Durasi (menit)', 'Status', 'Hasil', 'Catatan Masuk', 'Catatan Keluar',
  'Lokasi Masuk', 'Akurasi Masuk (m)', 'Lokasi Keluar', 'Akurasi Keluar (m)', 'Jarak Masuk-Keluar (m)',
  'Foto Masuk', 'Foto Keluar', 'Terakhir Diperbarui',
];

function setup() {
  getSheet_();
  getFolder_();
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.token === undefined) {
    // Tanpa token: tampilkan aplikasi absensi (file HTML `index`).
    try {
      return HtmlService.createHtmlOutputFromFile('index')
        .setTitle('Absensi Lapangan')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
    } catch (err) {
      return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:16px">Tambahkan file HTML bernama <b>index</b> ' +
        'berisi absensi.html di proyek Apps Script ini, lalu terbitkan versi baru.</p>');
    }
  }
  if (p.token !== KODE_AKSES) return json_({ ok: false, error: 'Kode akses salah' });
  const sh = getSheet_();
  return json_({ ok: true, sheet: SpreadsheetApp.getActiveSpreadsheet().getName(), rows: Math.max(0, sh.getLastRow() - 1) });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Data tidak valid' }); }
  if (!body || body.token !== KODE_AKSES) return json_({ ok: false, error: 'Kode akses salah' });
  return json_(save_(body.record));
}

// ---- Dipanggil aplikasi lewat google.script.run saat dibuka dari URL Web App ----
function simpanKunjungan(record) { return save_(record); }
function infoSheet() {
  const sh = getSheet_();
  return { ok: true, sheet: SpreadsheetApp.getActiveSpreadsheet().getName(), rows: Math.max(0, sh.getLastRow() - 1) };
}
function urlAplikasi() { return ScriptApp.getService().getUrl(); }

function save_(r) {
  if (!r || !r.id || !r.inTime) return { ok: false, error: 'Data kunjungan tidak lengkap' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return { ok: false, error: 'Server sibuk, coba lagi' };
  try {
    upsert_(r);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  } finally {
    lock.releaseLock();
  }
}

function upsert_(r) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = getSheet_();
  const tz = ss.getSpreadsheetTimeZone();
  const col = (name) => HEADERS.indexOf(name);

  const found = sh.getRange('A:A').createTextFinder(String(r.id)).matchEntireCell(true).findNext();
  const row = found ? found.getRow() : 0;
  const old = row ? sh.getRange(row, 1, 1, HEADERS.length).getFormulas()[0] : [];
  const oldVals = row ? sh.getRange(row, 1, 1, HEADERS.length).getValues()[0] : [];
  const keep = (name) => old[col(name)] || oldVals[col(name)] || '';

  // Foto hanya diunggah sekali; kiriman ulang tidak membuat file ganda.
  let inPhoto = keep('Foto Masuk');
  if (!inPhoto && r.inPhoto) inPhoto = link_(savePhoto_(r.inPhoto, r, 'masuk', tz), 'Lihat foto');
  let outPhoto = keep('Foto Keluar');
  if (!outPhoto && r.outPhoto) outPhoto = link_(savePhoto_(r.outPhoto, r, 'keluar', tz), 'Lihat foto');

  const fmt = (ms, pattern) => (ms ? Utilities.formatDate(new Date(ms), tz, pattern) : '');
  const place = (lat, lng) => (lat != null && lng != null ? link_(`https://www.google.com/maps?q=${lat},${lng}`, `${lat}, ${lng}`) : '');

  const values = [
    "'" + r.id,
    fmt(r.inTime, 'yyyy-MM-dd'),
    text_(r.name), text_(r.empId), text_(r.role), text_(r.area),
    text_(r.customer), text_(r.purpose),
    fmt(r.inTime, 'HH:mm'),
    fmt(r.outTime, 'HH:mm'),
    r.outTime ? Math.round((r.outTime - r.inTime) / 60000) : '',
    r.outTime ? 'Selesai' : 'Berlangsung',
    text_(r.result), text_(r.inNote), text_(r.outNote),
    place(r.inLat, r.inLng), num_(r.inAcc),
    place(r.outLat, r.outLng), num_(r.outAcc),
    num_(r.dist),
    inPhoto, outPhoto,
    fmt(Date.now(), 'yyyy-MM-dd HH:mm:ss'),
  ];

  if (row) sh.getRange(row, 1, 1, values.length).setValues([values]);
  else sh.appendRow(values);
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#0f6e5a').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}

function getFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PHOTO_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* folder dihapus, buat ulang */ }
  }
  const folder = DriveApp.createFolder(PHOTO_FOLDER);
  props.setProperty('PHOTO_FOLDER_ID', folder.getId());
  return folder;
}

function savePhoto_(dataUrl, r, kind, tz) {
  const m = /^data:(image\/[a-z]+);base64,(.+)$/i.exec(String(dataUrl));
  if (!m) return '';
  const name = [Utilities.formatDate(new Date(r.inTime), tz, 'yyyyMMdd_HHmm'), r.name, r.customer, kind]
    .join('_').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120) + '.jpg';
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name);
  return getFolder_().createFile(blob).getUrl();
}

// Teks dari petugas tidak boleh terbaca sebagai rumus.
function text_(v) {
  const s = v == null ? '' : String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function num_(v) { return typeof v === 'number' && isFinite(v) ? v : ''; }
function link_(url, label) {
  if (!url) return '';
  return '=HYPERLINK("' + url.replace(/"/g, '""') + '","' + label.replace(/"/g, '""') + '")';
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
