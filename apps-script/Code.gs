/**
 * Arsip Nota Kendaraan — backend Google Apps Script.
 *
 * Data nota disimpan di sheet "Nota" (satu baris per nota), foto nota disimpan di Google Drive
 * dalam folder "Arsip Nota - Foto/<yyyy-MM>". Halaman aplikasinya adalah file HTML "nota"
 * (isi dari nota.html di repo) yang memanggil fungsi api_* di bawah lewat google.script.run.
 *
 * Cara pasang: lihat apps-script/README.md.
 */

var SHEET_NAME = 'Nota';
var REKAP_NAME = 'Rekap';
var FOLDER_NAME = 'Arsip Nota - Foto';
var APP_TITLE = 'Arsip Nota Kendaraan dan Support';
var TIME_ZONE = 'Asia/Makassar'; // WITA (UTC+8)

// [kunci di aplikasi, judul kolom di sheet, format angka]
var COLS = [
  ['id', 'ID', '@'],
  ['date', 'Tanggal', 'dd/mm/yyyy'],
  ['time', 'Jam', '@'],
  ['type', 'Jenis', '@'],
  ['amount', 'Nominal', '"Rp"#,##0'],
  ['owner', 'Yang Berhak', '@'],
  ['supportType', 'Jenis Support', '@'],
  ['recipient', 'Tujuan/Penerima', '@'],
  ['place', 'Lokasi/SPBU', '@'],
  ['fuelType', 'Jenis BBM', '@'],
  ['liters', 'Liter', '0.00'],
  ['pricePerLiter', 'Harga/Liter', '"Rp"#,##0'],
  ['odometer', 'Odometer', '#,##0'],
  ['plate', 'Plat', '@'],
  ['payment', 'Pembayaran', '@'],
  ['note', 'Catatan', '@'],
  ['photoLink', 'Foto', 'General'],
  ['photoId', 'Foto ID', '@'],
  ['thumb', 'Thumbnail', '@'],
  ['createdAt', 'Dibuat', 'dd/mm/yyyy hh:mm'],
  ['updatedAt', 'Diubah', 'dd/mm/yyyy hh:mm']
];

/* ------------------------------------------------------------------ */
/* Halaman web & menu spreadsheet                                      */
/* ------------------------------------------------------------------ */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('nota')
    .setTitle(APP_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Arsip Nota')
    .addItem('Buka aplikasi', 'openAppDialog')
    .addItem('Siapkan / perbaiki sheet', 'setup')
    .addItem('Atur kunci AI (baca nota otomatis)', 'aturKunciAI')
    .addToUi();
}

function openAppDialog() {
  var html = HtmlService.createHtmlOutputFromFile('nota').setWidth(780).setHeight(720);
  SpreadsheetApp.getUi().showModalDialog(html, APP_TITLE);
}

/** Jalankan sekali dari editor untuk memberi izin dan membuat sheet + folder foto. */
function setup() {
  // Setiap langkah dicatat di Log eksekusi, supaya kalau ada error terlihat di langkah mana.
  var step = function (label, fn) {
    console.log('▶ ' + label + '…');
    try {
      var out = fn();
      console.log('✔ ' + label);
      return out;
    } catch (e) {
      console.error('✖ Gagal di langkah "' + label + '": ' + (e && e.message ? e.message : e));
      throw e;
    }
  };
  var ss = step('1/4 Membuka spreadsheet', getSpreadsheet_);
  var sh = step('2/4 Menyiapkan sheet Nota & Rekap', getSheet_);
  step('3/4 Mengatur zona waktu ' + TIME_ZONE, function () {
    if (ss.getSpreadsheetTimeZone() !== TIME_ZONE) ss.setSpreadsheetTimeZone(TIME_ZONE);
  });
  var folder = step('4/4 Menyiapkan folder foto di Drive', getFolder_);
  var info = 'Selesai.\nSheet: ' + ss.getUrl() + '\nZona waktu: ' + TIME_ZONE + '\nFolder foto: ' + folder.getUrl();
  console.log(info);
  return info;
}

/** Tes kecil: hanya membaca nama spreadsheet. Dipakai untuk memastikan izin & akun sudah benar. */
function cekKoneksi() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  console.log(ss ? 'Terhubung ke spreadsheet: ' + ss.getName() : 'Skrip ini tidak menempel di spreadsheet (skrip mandiri).');
  console.log('Drive OK, folder root: ' + DriveApp.getRootFolder().getName());
}

/* ------------------------------------------------------------------ */
/* API yang dipanggil dari nota.html                                   */
/* ------------------------------------------------------------------ */

function api_list() {
  var sh = getSheet_();
  var ss = sh.getParent();
  var map = colMap_(sh);
  var tz = ss.getSpreadsheetTimeZone();
  var notes = [];
  var last = sh.getLastRow();
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues();
    for (var i = 0; i < values.length; i++) {
      var n = rowToNote_(getter_(values[i], map), tz);
      if (!n) continue;
      if (!n.id) {
        // Baris yang diketik manual di sheet: beri ID supaya bisa diubah dari aplikasi.
        n.id = Utilities.getUuid();
        sh.getRange(i + 2, map.id).setNumberFormat('@').setValue(n.id);
      }
      notes.push(n);
    }
  }
  return { notes: notes, url: ss.getUrl(), folderUrl: getFolder_().getUrl() };
}

/**
 * Simpan (tambah atau ubah) satu nota.
 * photo: null = foto tidak berubah; {remove:true} = hapus foto;
 *        {data:<base64>, mime:'image/jpeg', thumb:<dataURL kecil>} = foto baru.
 */
function api_save(note, photo) {
  if (!note || !/^\d{4}-\d{2}-\d{2}$/.test(String(note.date))) throw new Error('Tanggal tidak valid');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = getSheet_();
    var map = colMap_(sh);
    var ncol = sh.getLastColumn();
    var tz = sh.getParent().getSpreadsheetTimeZone();
    var id = String(note.id || Utilities.getUuid());

    var rowIdx = findRow_(sh, map, id);
    var existingRow = null, existing = null;
    if (rowIdx) {
      existingRow = sh.getRange(rowIdx, 1, 1, ncol).getValues()[0];
      existing = rowToNote_(getter_(existingRow, map), tz);
    }

    var photoId = existing ? existing.photoId : '';
    var thumb = existing ? existing.thumb : '';
    if (photo && photo.data) {
      var file = savePhoto_(note, id, photo.data, photo.mime);
      if (photoId) trashFile_(photoId);
      photoId = file.getId();
      thumb = String(photo.thumb || '');
    } else if (photo && photo.remove) {
      if (photoId) trashFile_(photoId);
      photoId = '';
      thumb = '';
    }
    if (thumb.length > 45000) thumb = ''; // batas isi sel 50.000 karakter

    var now = Date.now();
    var type = note.type === 'bensin' || note.type === 'support' ? note.type : 'parkir';
    var amount = Math.max(0, Math.round(Number(note.amount) || 0));
    var liters = type === 'bensin' ? num_(note.liters) : null;
    var rec = {
      id: id,
      date: String(note.date),
      time: /^\d{2}:\d{2}$/.test(String(note.time)) ? String(note.time) : '',
      type: type,
      amount: amount,
      owner: str_(note.owner),
      supportType: type === 'support' ? str_(note.supportType) : '',
      recipient: type === 'support' ? str_(note.recipient) : '',
      place: str_(note.place),
      fuelType: type === 'bensin' ? str_(note.fuelType) : '',
      liters: liters,
      odometer: type === 'bensin' ? num_(note.odometer) : null,
      plate: type === 'support' ? '' : str_(note.plate).toUpperCase(),
      payment: str_(note.payment),
      note: str_(note.note),
      photoId: photoId,
      thumb: thumb,
      createdAt: (existing && existing.createdAt) || Number(note.createdAt) || now,
      updatedAt: Number(note.updatedAt) || now
    };

    var cells = {
      id: rec.id,
      date: Utilities.parseDate(rec.date, tz, 'yyyy-MM-dd'),
      time: rec.time,
      type: typeLabel_(type),
      amount: rec.amount,
      owner: text_(rec.owner),
      supportType: text_(rec.supportType),
      recipient: text_(rec.recipient),
      place: text_(rec.place),
      fuelType: text_(rec.fuelType),
      liters: rec.liters == null ? '' : rec.liters,
      pricePerLiter: rec.liters ? Math.round(rec.amount / rec.liters) : '',
      odometer: rec.odometer == null ? '' : rec.odometer,
      plate: text_(rec.plate),
      payment: text_(rec.payment),
      note: text_(rec.note),
      photoLink: photoId ? '=HYPERLINK("' + driveUrl_(photoId) + '","Lihat foto")' : '',
      photoId: photoId,
      thumb: thumb,
      createdAt: new Date(rec.createdAt),
      updatedAt: new Date(rec.updatedAt)
    };

    if (!rowIdx) {
      rowIdx = sh.getLastRow() + 1;
      if (rowIdx > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
    }
    var range = sh.getRange(rowIdx, 1, 1, ncol);
    var row = existingRow ? existingRow.slice() : blankRow_(ncol);
    var formats = range.getNumberFormats()[0];
    COLS.forEach(function (c) {
      var col = map[c[0]];
      if (!col) return;
      row[col - 1] = cells[c[0]];
      formats[col - 1] = c[2];
    });
    range.setNumberFormats([formats]);
    range.setValues([row]);

    rec.photoUrl = photoId ? driveUrl_(photoId) : '';
    return rec;
  } finally {
    lock.releaseLock();
  }
}

function api_delete(id) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = getSheet_();
    var map = colMap_(sh);
    var rowIdx = findRow_(sh, map, String(id));
    if (!rowIdx) return false;
    var photoId = map.photoId ? String(sh.getRange(rowIdx, map.photoId).getValue() || '') : '';
    if (photoId) trashFile_(photoId);
    sh.deleteRow(rowIdx);
    return true;
  } finally {
    lock.releaseLock();
  }
}

/** Foto asli dalam base64. Hanya file di dalam folder arsip yang boleh diambil. */
function api_photo(photoId) {
  var file = DriveApp.getFileById(String(photoId));
  if (!isInAppFolder_(file)) throw new Error('Foto ini bukan bagian dari arsip nota');
  var blob = file.getBlob();
  return { data: Utilities.base64Encode(blob.getBytes()), mime: blob.getContentType() };
}

/* ------------------------------------------------------------------ */
/* Spreadsheet                                                         */
/* ------------------------------------------------------------------ */

function getSpreadsheet_() {
  // Skrip yang menempel di spreadsheet (Ekstensi > Apps Script) langsung memakai spreadsheet itu.
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  // Skrip mandiri: pakai spreadsheet yang pernah dibuat, atau buat baru.
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { /* terhapus: buat ulang */ }
  }
  var ss = SpreadsheetApp.create(APP_TITLE);
  ss.setSpreadsheetTimeZone(TIME_ZONE);
  props.setProperty('SHEET_ID', ss.getId());
  return ss;
}

function getSheet_() {
  var ss = getSpreadsheet_();
  var sh = ss.getSheetByName(SHEET_NAME);
  var created = false;
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME, 0);
    created = true;
  }
  ensureHeaders_(sh, created);
  return sh;
}

function ensureHeaders_(sh, created) {
  var lastCol = Math.max(sh.getLastColumn(), 1);
  var header = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (v) { return String(v).trim(); });
  var missing = COLS.filter(function (c) { return header.indexOf(c[1]) === -1; });
  if (!missing.length) return;
  var empty = header.every(function (v) { return v === ''; });
  var start = empty ? 1 : lastCol + 1;
  var need = start + missing.length - 1;
  if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
  sh.getRange(1, start, 1, missing.length).setValues([missing.map(function (c) { return c[1]; })]);
  if (empty || created) formatSheet_(sh);
}

function formatSheet_(sh) {
  var map = colMap_(sh);
  var ncol = sh.getLastColumn();
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, ncol).setFontWeight('bold').setBackground('#1f6f5c').setFontColor('#ffffff');
  if (map.thumb) sh.hideColumns(map.thumb);
  if (map.photoId) sh.hideColumns(map.photoId);
  if (map.id) sh.setColumnWidth(map.id, 90);
  if (map.place) sh.setColumnWidth(map.place, 200);
  if (map.note) sh.setColumnWidth(map.note, 220);
  ensureRekap_(sh.getParent(), map);
}

/** Sheet "Rekap": total per bulan, dipisah Bensin, Parkir, dan Support. */
function ensureRekap_(ss, map) {
  if (ss.getSheetByName(REKAP_NAME) || !map.date || !map.type || !map.amount) return;
  var r = ss.insertSheet(REKAP_NAME);
  var B = colLetter_(map.date), D = colLetter_(map.type), E = colLetter_(map.amount);
  var q = 'select year(' + B + '), month(' + B + ')+1, sum(' + E + ') where ' + B + ' is not null ' +
    'group by year(' + B + '), month(' + B + ')+1 pivot ' + D + ' ' +
    "label year(" + B + ") 'Tahun', month(" + B + ")+1 'Bulan'";
  r.getRange('A1').setFormula('=QUERY(' + SHEET_NAME + '!A:' + colLetter_(sh_lastKeyCol_(map)) + ',"' + q + '",1)');
  r.getRange('C:F').setNumberFormat('"Rp"#,##0');
  r.getRange('A1:F1').setFontWeight('bold');
}

function sh_lastKeyCol_(map) {
  var m = 1;
  Object.keys(map).forEach(function (k) { if (map[k] > m) m = map[k]; });
  return m;
}

function colLetter_(n) {
  var s = '';
  while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/** kunci aplikasi -> nomor kolom (1-based), berdasarkan judul kolom; urutan kolom boleh diubah. */
function colMap_(sh) {
  var header = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0]
    .map(function (v) { return String(v).trim(); });
  var map = {};
  COLS.forEach(function (c) {
    var i = header.indexOf(c[1]);
    if (i !== -1) map[c[0]] = i + 1;
  });
  return map;
}

function getter_(row, map) {
  return function (k) { return map[k] ? row[map[k] - 1] : ''; };
}

function findRow_(sh, map, id) {
  var last = sh.getLastRow();
  if (!map.id || last < 2 || !id) return 0;
  var cell = sh.getRange(2, map.id, last - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return cell ? cell.getRow() : 0;
}

function rowToNote_(get, tz) {
  var d = get('date');
  var date = d instanceof Date ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : String(d || '').trim();
  var m = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) date = m[3] + '-' + pad_(m[2]) + '-' + pad_(m[1]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  var t = get('time');
  var time = t instanceof Date ? Utilities.formatDate(t, tz, 'HH:mm') : String(t || '').trim();
  var tm = time.match(/^(\d{1,2})[:.](\d{2})/);
  time = tm ? pad_(tm[1]) + ':' + tm[2] : '';

  var tv = String(get('type'));
  var type = /bensin|bbm|fuel/i.test(tv) ? 'bensin' : /support/i.test(tv) ? 'support' : 'parkir';
  var photoId = String(get('photoId') || '').trim();
  return {
    id: String(get('id') || '').trim(),
    date: date,
    time: time,
    type: type,
    amount: num_(get('amount')) || 0,
    place: String(get('place') || ''),
    owner: String(get('owner') || ''),
    supportType: String(get('supportType') || ''),
    recipient: String(get('recipient') || ''),
    fuelType: String(get('fuelType') || ''),
    liters: num_(get('liters')),
    odometer: num_(get('odometer')),
    plate: String(get('plate') || ''),
    payment: String(get('payment') || ''),
    note: String(get('note') || ''),
    photoId: photoId,
    photoUrl: photoId ? driveUrl_(photoId) : '',
    thumb: String(get('thumb') || ''),
    createdAt: ts_(get('createdAt')),
    updatedAt: ts_(get('updatedAt'))
  };
}

/* ------------------------------------------------------------------ */
/* Google Drive                                                        */
/* ------------------------------------------------------------------ */

function getFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('FOLDER_ID');
  if (id) {
    try {
      var f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (e) { /* dihapus: buat ulang */ }
  }
  var it = DriveApp.getFoldersByName(FOLDER_NAME);
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', folder.getId());
  return folder;
}

function getSubfolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function savePhoto_(note, id, b64, mime) {
  mime = /^image\/[\w.+-]+$/.test(String(mime)) ? String(mime) : 'image/jpeg';
  var ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  var folder = getSubfolder_(getFolder_(), String(note.date).slice(0, 7));
  var place = str_(note.place).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40);
  var name = [note.date, typeKey_(note.type), place, id.slice(0, 6)]
    .filter(function (s) { return s; }).join('_') + '.' + ext;
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), mime, name);
  var file = folder.createFile(blob);
  file.setDescription('Nota ' + typeKey_(note.type) + ' ' + note.date +
    (note.place ? ' — ' + str_(note.place) : '') + ' — Rp' + (Number(note.amount) || 0));
  return file;
}

function trashFile_(id) {
  try {
    var f = DriveApp.getFileById(id);
    if (isInAppFolder_(f)) f.setTrashed(true);
  } catch (e) { /* sudah tidak ada */ }
}

function isInAppFolder_(file) {
  var rootId = getFolder_().getId();
  var parents = file.getParents();
  while (parents.hasNext()) {
    var p = parents.next();
    if (p.getId() === rootId) return true;
    var gp = p.getParents();
    while (gp.hasNext()) if (gp.next().getId() === rootId) return true;
  }
  return false;
}

function driveUrl_(id) {
  return 'https://drive.google.com/file/d/' + id + '/view';
}

/* ------------------------------------------------------------------ */
/* Utilitas                                                            */
/* ------------------------------------------------------------------ */

function typeKey_(t) { return t === 'bensin' || t === 'support' ? t : 'parkir'; }
function typeLabel_(t) { return t === 'bensin' ? 'Bensin' : t === 'support' ? 'Support' : 'Parkir'; }
function pad_(n) { return ('0' + n).slice(-2); }
function str_(v) { return v == null ? '' : String(v).trim().slice(0, 1000); }
/** Teks yang diawali = + - @ diberi apostrof agar tidak dibaca sebagai rumus. */
function text_(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; }
function blankRow_(n) { var r = []; for (var i = 0; i < n; i++) r.push(''); return r; }
function ts_(v) { return v instanceof Date ? v.getTime() : (Number(v) || 0); }
function num_(v) {
  if (v === '' || v == null) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  var s = String(v).replace(/[^\d,.\-]/g, '');
  // Format Indonesia: titik = ribuan, koma = desimal.
  if (s.indexOf(',') !== -1) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  var n = parseFloat(s);
  return isFinite(n) ? n : null;
}

/* ------------------------------------------------------------------ */
/* Baca nota otomatis dengan AI (Claude API)                           */
/* ------------------------------------------------------------------ */

var AI_DEFAULT_MODEL = 'claude-opus-5-5';       // bisa diganti lewat properti skrip AI_MODEL
var AI_ENDPOINT = 'https://api.anthropic.com/v1/messages';
var AI_MAX_BASE64 = 6500000;                    // ±4,8 MB; batas gambar API 5 MB

var SCAN_SCHEMA = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['parkir', 'bensin', 'support'] },
    date: { type: 'string' },
    time: { type: 'string' },
    amount: { type: 'integer' },
    place: { type: 'string' },
    payment: { type: 'string', enum: ['', 'Tunai', 'QRIS', 'E-money / Flazz', 'Debit', 'Kartu kredit', 'Lainnya'] },
    fuelType: { type: 'string' },
    liters: { type: 'number' },
    odometer: { type: 'integer' },
    plate: { type: 'string' },
    supportType: { type: 'string' },
    recipient: { type: 'string' },
    confidence: { type: 'string', enum: ['tinggi', 'sedang', 'rendah'] },
    warning: { type: 'string' }
  },
  required: ['type', 'date', 'time', 'amount', 'place', 'payment', 'fuelType', 'liters', 'odometer',
             'plate', 'supportType', 'recipient', 'confidence', 'warning'],
  additionalProperties: false
};

/** Apakah kunci API Claude sudah diatur? (kuncinya sendiri tidak pernah dikirim ke browser) */
function api_aiStatus() {
  var props = PropertiesService.getScriptProperties();
  return { enabled: !!props.getProperty('ANTHROPIC_API_KEY'), model: props.getProperty('AI_MODEL') || AI_DEFAULT_MODEL };
}

/**
 * Membaca foto nota dan mengembalikan isian yang diusulkan.
 * photo: {data:<base64>, mime:'image/jpeg'}. Tidak menyimpan apa pun; hasilnya hanya mengisi formulir.
 */
function api_scan(photo) {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Kunci API Claude belum diatur (menu Arsip Nota → Atur kunci AI).');
  if (!photo || !photo.data) throw new Error('Foto kosong');
  if (String(photo.data).length > AI_MAX_BASE64) throw new Error('Foto terlalu besar untuk dibaca AI');
  var mime = /^image\/(jpeg|png|webp|gif)$/.test(String(photo.mime)) ? String(photo.mime) : 'image/jpeg';
  var today = Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd');

  var prompt =
    'Ini foto nota/struk dari Indonesia. Baca isinya dan isi semua kolom dengan akurat.\n' +
    '- type: "parkir" untuk karcis/struk parkir; "bensin" untuk struk SPBU/BBM; "support" untuk nota lain ' +
    '(konsumsi, transport, hadiah, dll).\n' +
    '- date: format YYYY-MM-DD. Hari ini ' + today + '; jika tahun tidak tertera, pakai tahun ini. ' +
    'time: format HH:MM 24 jam (waktu keluar/transaksi bila ada).\n' +
    '- amount: total yang dibayar, rupiah bulat tanpa titik/koma (mis. 15000). Bukan uang tunai yang diberikan atau kembalian.\n' +
    '- place: nama lokasi/SPBU/toko beserta nomor SPBU bila ada.\n' +
    '- payment: pilih yang paling cocok dari daftar, atau "" bila tidak tertera.\n' +
    '- Khusus bensin: fuelType (mis. Pertalite, Pertamax), liters (volume, titik sebagai desimal), odometer jika tercetak.\n' +
    '- plate: plat nomor bila tercetak. supportType: jenis pengeluaran (mis. Konsumsi, Transport) untuk type support; ' +
    'recipient hanya bila tertulis jelas.\n' +
    '- Jangan menebak. Untuk data yang tidak terbaca atau tidak ada: "" untuk teks, 0 untuk angka.\n' +
    '- confidence: tinggi/sedang/rendah. warning: tulis singkat bila ada bagian buram, terpotong, atau ragu ' +
    '(mis. total tidak jelas); jika tidak ada, "".';

  var body = {
    model: props.getProperty('AI_MODEL') || AI_DEFAULT_MODEL,
    max_tokens: 4000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCAN_SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: mime, data: String(photo.data) } },
        { type: 'text', text: prompt }
      ]
    }]
  };

  var res = UrlFetchApp.fetch(AI_ENDPOINT, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  var text = res.getContentText();
  var json;
  try { json = JSON.parse(text); } catch (e) { json = null; }
  if (code !== 200 || !json) {
    var msg = json && json.error && json.error.message ? json.error.message : text.slice(0, 200);
    if (code === 401) msg = 'Kunci API Claude tidak valid';
    else if (code === 429) msg = 'Terlalu banyak permintaan, coba lagi sebentar';
    else if (code === 402 || /credit balance/i.test(msg)) msg = 'Saldo kredit API Claude habis';
    throw new Error('AI (' + code + '): ' + msg);
  }
  if (json.stop_reason === 'refusal') throw new Error('AI menolak membaca foto ini');
  if (json.stop_reason === 'max_tokens') throw new Error('Jawaban AI terpotong, coba lagi');
  var out = '';
  (json.content || []).forEach(function (b) { if (b.type === 'text') out += b.text; });
  var r;
  try { r = JSON.parse(out); } catch (e) { throw new Error('Jawaban AI tidak dapat dibaca'); }
  return sanitizeScan_(r);
}

/** Membersihkan hasil AI: hanya nilai yang masuk akal yang diteruskan ke formulir. */
function sanitizeScan_(r) {
  var date = /^\d{4}-\d{2}-\d{2}$/.test(String(r.date)) ? String(r.date) : '';
  if (date) {
    var y = +date.slice(0, 4), now = new Date().getFullYear();
    if (y < now - 5 || y > now + 1) date = '';
  }
  var tm = String(r.time || '').match(/^(\d{1,2})[:.](\d{2})/);
  var time = tm && +tm[1] < 24 && +tm[2] < 60 ? pad_(tm[1]) + ':' + tm[2] : '';
  var amount = Math.round(Number(r.amount) || 0);
  var liters = Number(r.liters) || 0;
  var type = r.type === 'bensin' || r.type === 'support' ? r.type : 'parkir';
  return {
    type: type,
    date: date,
    time: time,
    amount: amount > 0 && amount < 1e10 ? amount : 0,
    place: str_(r.place),
    payment: str_(r.payment),
    fuelType: type === 'bensin' ? str_(r.fuelType) : '',
    liters: type === 'bensin' && liters > 0 && liters < 1000 ? Math.round(liters * 100) / 100 : 0,
    odometer: type === 'bensin' && Number(r.odometer) > 0 ? Math.round(Number(r.odometer)) : 0,
    plate: type === 'support' ? '' : str_(r.plate).toUpperCase(),
    supportType: type === 'support' ? str_(r.supportType) : '',
    recipient: type === 'support' ? str_(r.recipient) : '',
    confidence: ['tinggi', 'sedang', 'rendah'].indexOf(r.confidence) !== -1 ? r.confidence : 'sedang',
    warning: str_(r.warning)
  };
}

/** Menu: simpan kunci API di Properti Skrip (tidak terlihat oleh pengguna aplikasi). */
function aturKunciAI() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt('Kunci API Claude',
    'Tempel kunci API dari console.anthropic.com (diawali "sk-ant-"). Kosongkan lalu OK untuk menghapus.',
    ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  var key = res.getResponseText().trim();
  var props = PropertiesService.getScriptProperties();
  if (!key) { props.deleteProperty('ANTHROPIC_API_KEY'); ui.alert('Kunci AI dihapus. Pembacaan nota otomatis nonaktif.'); return; }
  if (!/^sk-ant-/.test(key)) { ui.alert('Kunci tidak dikenali. Kunci Claude diawali "sk-ant-".'); return; }
  props.setProperty('ANTHROPIC_API_KEY', key);
  ui.alert('Kunci AI tersimpan. Muat ulang aplikasi, lalu foto nota akan dibaca otomatis.');
}

/** Tes dari editor: kirim gambar kecil ke AI untuk memastikan kunci dan izin berfungsi. */
function cekAI() {
  var st = api_aiStatus();
  if (!st.enabled) throw new Error('Kunci belum diatur: Pengaturan proyek → Properti skrip → ANTHROPIC_API_KEY');
  var png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  var r = api_scan({ data: png, mime: 'image/png' });
  console.log('AI OK (model ' + st.model + '): ' + JSON.stringify(r));
}
