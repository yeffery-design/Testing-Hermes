/**
 * Rekam Resi Barang Masuk
 * Foto resi -> Gemini AI (ekstraksi data) -> Google Sheet
 *
 * Setup: lihat README.md. Jalankan setup() sekali dari editor.
 */

const CONFIG = {
  SHEET_NAME: 'Resi Masuk',
  FOLDER_NAME: 'Foto Resi Masuk',
  DEFAULT_MODEL: 'gemini-2.5-flash',
  HEADERS: [
    'Timestamp', 'Tanggal Terima', 'Ekspedisi', 'No Resi', 'Pengirim',
    'Penerima', 'No Telp Penerima', 'Alamat Tujuan', 'Isi Barang',
    'Jumlah Koli', 'Berat (kg)', 'Catatan', 'Link Foto', 'Dicatat Oleh'
  ]
};

/** Jalankan sekali dari editor: membuat Spreadsheet + folder foto. */
function setup() {
  const props = PropertiesService.getScriptProperties();
  let ssId = props.getProperty('SPREADSHEET_ID');
  if (!ssId) {
    const ss = SpreadsheetApp.create('Data Resi Barang Masuk');
    ssId = ss.getId();
    props.setProperty('SPREADSHEET_ID', ssId);
  }
  getSheet_();
  if (!props.getProperty('FOLDER_ID')) {
    props.setProperty('FOLDER_ID', DriveApp.createFolder(CONFIG.FOLDER_NAME).getId());
  }
  if (!props.getProperty('GEMINI_API_KEY')) {
    Logger.log('PENTING: isi Script Property GEMINI_API_KEY (Project Settings > Script Properties).');
  }
  Logger.log('Spreadsheet: ' + SpreadsheetApp.openById(ssId).getUrl());
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Rekam Resi Masuk')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getSheet_() {
  const props = PropertiesService.getScriptProperties();
  const ssId = props.getProperty('SPREADSHEET_ID');
  const ss = ssId ? SpreadsheetApp.openById(ssId) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Spreadsheet belum diset. Jalankan setup() dulu.');
  let sh = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sh) {
    sh = ss.getSheets()[0].getLastRow() === 0 ? ss.getSheets()[0].setName(CONFIG.SHEET_NAME) : ss.insertSheet(CONFIG.SHEET_NAME);
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, CONFIG.HEADERS.length).setValues([CONFIG.HEADERS])
      .setFontWeight('bold').setBackground('#1a73e8').setFontColor('#fff');
    sh.setFrozenRows(1);
  }
  return sh;
}

/**
 * Dipanggil dari client: kirim foto (base64) ke Gemini, kembalikan data terstruktur.
 * @param {string} base64 data gambar tanpa prefix data:
 * @param {string} mimeType mis. image/jpeg
 */
function extractResi(base64, mimeType) {
  const props = PropertiesService.getScriptProperties();
  const apiKey = props.getProperty('GEMINI_API_KEY');
  if (!apiKey) throw new Error('GEMINI_API_KEY belum diisi di Script Properties.');
  const model = props.getProperty('GEMINI_MODEL') || CONFIG.DEFAULT_MODEL;

  const prompt =
    'Kamu membaca foto resi/label pengiriman paket di Indonesia (JNE, J&T, SiCepat, AnterAja, ' +
    'Ninja, Pos, TIKI, Shopee Express, dll). Ekstrak data dari gambar. ' +
    'Jika suatu data tidak terlihat, isi string kosong (angka: 0). Jangan menebak. ' +
    '"no_resi" adalah nomor resi/AWB tanpa spasi. "ekspedisi" adalah nama kurir.';

  const schema = {
    type: 'OBJECT',
    properties: {
      ekspedisi: { type: 'STRING' },
      no_resi: { type: 'STRING' },
      pengirim: { type: 'STRING' },
      penerima: { type: 'STRING' },
      telp_penerima: { type: 'STRING' },
      alamat_tujuan: { type: 'STRING' },
      isi_barang: { type: 'STRING' },
      jumlah_koli: { type: 'NUMBER' },
      berat_kg: { type: 'NUMBER' },
      catatan: { type: 'STRING' }
    },
    required: ['ekspedisi', 'no_resi', 'pengirim', 'penerima']
  };

  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
  const payload = {
    contents: [{
      parts: [
        { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64 } },
        { text: prompt }
      ]
    }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: schema,
      temperature: 0
    }
  };

  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': apiKey },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  const code = res.getResponseCode();
  const body = res.getContentText();
  if (code !== 200) throw new Error('Gemini error ' + code + ': ' + body.slice(0, 300));

  const json = JSON.parse(body);
  const text = json.candidates && json.candidates[0] && json.candidates[0].content &&
    json.candidates[0].content.parts && json.candidates[0].content.parts[0].text;
  if (!text) throw new Error('Gemini tidak mengembalikan hasil. Coba foto ulang.');
  const data = JSON.parse(text);
  data.no_resi = String(data.no_resi || '').replace(/\s+/g, '');
  data.duplikat = data.no_resi ? isDuplicate_(data.no_resi) : false;
  return data;
}

function isDuplicate_(noResi) {
  const sh = getSheet_();
  const last = sh.getLastRow();
  if (last < 2) return false;
  const col = sh.getRange(2, 4, last - 1, 1).getValues();
  return col.some(r => String(r[0]).replace(/\s+/g, '') === noResi);
}

/**
 * Simpan data (yang sudah dikoreksi user) + foto ke Drive.
 * @param {Object} d data form
 * @param {string} base64 foto
 * @param {string} mimeType
 */
function saveResi(d, base64, mimeType) {
  if (!d || !d.no_resi) throw new Error('No resi wajib diisi.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const noResi = String(d.no_resi).replace(/\s+/g, '');
    if (isDuplicate_(noResi) && !d.force) {
      return { ok: false, duplicate: true, message: 'No resi ' + noResi + ' sudah tercatat.' };
    }

    let link = '';
    if (base64) {
      const props = PropertiesService.getScriptProperties();
      const folderId = props.getProperty('FOLDER_ID');
      const folder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.getRootFolder();
      const ext = (mimeType || 'image/jpeg').split('/')[1] || 'jpg';
      const blob = Utilities.newBlob(Utilities.base64Decode(base64), mimeType || 'image/jpeg',
        noResi + '_' + Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyyMMdd_HHmmss') + '.' + ext);
      link = folder.createFile(blob).getUrl();
    }

    const sh = getSheet_();
    const me = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail();
    const tgl = d.tanggal_terima ? new Date(d.tanggal_terima) : new Date();
    sh.appendRow([
      new Date(), tgl, d.ekspedisi || '', "'" + noResi, d.pengirim || '',
      d.penerima || '', d.telp_penerima ? "'" + d.telp_penerima : '', d.alamat_tujuan || '',
      d.isi_barang || '', Number(d.jumlah_koli) || 1, Number(d.berat_kg) || 0,
      d.catatan || '', link, me
    ]);
    return { ok: true, message: 'Resi ' + noResi + ' tersimpan.', row: sh.getLastRow() };
  } finally {
    lock.releaseLock();
  }
}

/** 10 catatan terakhir untuk ditampilkan di UI. */
function getRecent() {
  const sh = getSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const n = Math.min(10, last - 1);
  return sh.getRange(last - n + 1, 1, n, CONFIG.HEADERS.length).getDisplayValues()
    .reverse().map(r => ({ tgl: r[1], ekspedisi: r[2], resi: r[3], penerima: r[5], barang: r[8] }));
}
