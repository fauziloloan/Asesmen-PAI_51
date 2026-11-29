export const SCHOOL_CONFIG = {
  SEKOLAH: 'SD NEGERI 2 LOLOAN TIMUR',
  ALAMAT_SEKOLAH: 'Jembrana',
  KOTA: 'Jembrana',
  KELAS: 'V',
  MATA_PELAJARAN: 'Pendidikan Agama Islam dan Budi Pekerti',
  MATERI: "Al-Qur'an, Aqidah, Akhlak, Fikih, dan Sejarah Kebudayaan Islam",
  GURU: 'Siti Humairoh, S.Pd',
  LABEL_NIP_GURU: 'NIPPPK',
  NIP_GURU: '199606212024212012',
  KEPALA_SEKOLAH: 'Drs. H. Ali Fauzi, M.Pd.I',
  NIP_KEPALA_SEKOLAH: '196612311989041006',
  KKTP: 75,
  EXAM_DURATION_SECONDS: 3600,
  MAX_VIOLATIONS: 3,
  ADMIN_PASSWORD: 'GURUADMIN',
  GOOGLE_APPS_SCRIPT_URL:
    'https://script.google.com/macros/s/AKfycbxkOkeUaANRii6gaCj5vocUi3dDdZGDnppsmsFkmw1COxnxZbHedV63P9BbDbdrJoYZ0w/exec',
};

export const STORAGE_KEYS = {
  QUESTIONS: 'sd2_loloan_timur_pai_questions_kelas5_v1',
  RESULTS: 'sd2_loloan_timur_pai_results_v1',
  ALLOW_REVIEW: 'sd2_loloan_timur_allow_review',
  STRICT_MODE: 'sd2_loloan_timur_strict_exam_mode',
  GAS_URL: 'sd2_loloan_timur_gas_url_v1',
  LIVE_SYNC: 'sd2_loloan_timur_live_sync',
  SYNC_CHANNEL: 'sd2_loloan_timur_exam_sync_channel',
};

export const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const GAS_SCRIPT_TEMPLATE = `/**
 * SKRIP GOOGLE APPS SCRIPT UNTUK REKAP MULTI-MAPEL & MULTI-APLIKASI
 * DALAM 1 FILE GOOGLE SPREADSHEET (SEKOLAH DASAR - JEMBRANA)
 *
 * FITUR UNGGULAN:
 * 1. Mendukung berbagai Mata Pelajaran (PAI & BP, Matematika, IPAS, Bahasa Indonesia, dll.)
 * 2. Mendukung banyak Aplikasi Web yang mengarah ke 1 URL Spreadsheet yang sama.
 * 3. AUTO TAB-ROUTING: Data otomatis masuk ke Tab Sheet sesuai nama Mata Pelajaran.
 */

function getTargetSheetName(mapel) {
  if (!mapel) return "PENDIDIKAN_AGAMA_ISLAM_BP";
  var clean = String(mapel).trim().toUpperCase();
  if (clean.indexOf("AGAMA") > -1 || clean.indexOf("PAI") > -1) return "PENDIDIKAN_AGAMA_ISLAM_BP";
  if (clean.indexOf("MATEMATIKA") > -1) return "MATEMATIKA";
  if (clean.indexOf("IPAS") > -1) return "IPAS";
  if (clean.indexOf("INDONESIA") > -1) return "BAHASA_INDONESIA";
  if (clean.indexOf("PANCASILA") > -1 || clean.indexOf("PPKN") > -1) return "PENDIDIKAN_PANCASILA";
  return clean.replace(/[^A-Z0-9_]/g, "_").substring(0, 30) || "REKAP_NILAI";
}

function getOrCreateSheet(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow([
      "Timestamp",
      "Nama",
      "Kelas",
      "Nomor Absen",
      "Tanggal Lahir",
      "Benar",
      "Salah",
      "Nilai",
      "Status",
      "Mata Pelajaran",
      "Sekolah"
    ]);
    sheet.getRange(1, 1, 1, 11).setFontWeight("bold");
  }
  return sheet;
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var mapelParam = (e && e.parameter && e.parameter.mataPelajaran) ? e.parameter.mataPelajaran : "ALL";
    var allData = [];
    var sheets = ss.getSheets();

    for (var s = 0; s < sheets.length; s++) {
      var sheet = sheets[s];
      var sheetName = sheet.getName();

      if (mapelParam !== "ALL" && sheetName !== getTargetSheetName(mapelParam)) {
        continue;
      }

      var values = sheet.getDataRange().getValues();
      if (values.length < 2) continue;

      var headers = values[0];
      for (var i = 1; i < values.length; i++) {
        var row = values[i];
        var obj = { _sheetSource: sheetName };
        for (var j = 0; j < headers.length; j++) {
          obj[headers[j]] = row[j];
        }
        allData.push(obj);
      }
    }

    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      data: allData
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var contents = JSON.parse(e.postData.contents);
    var action = contents.action || "submit";
    var mapelParam = contents.mataPelajaran || "Pendidikan Agama Islam & BP";
    var sheetName = getTargetSheetName(mapelParam);

    if (action === "delete") {
      var targetSheet = ss.getSheetByName(sheetName);
      if (!targetSheet) {
        return ContentService.createTextOutput(JSON.stringify({
          success: false,
          message: "Data tidak ditemukan di tab " + sheetName
        })).setMimeType(ContentService.MimeType.JSON);
      }

      var rows = targetSheet.getDataRange().getValues();
      for (var i = rows.length - 1; i >= 1; i--) {
        if (String(rows[i][0]) === String(contents.timestamp) &&
            String(rows[i][1]).toLowerCase() === String(contents.nama || contents.studentName || "").toLowerCase()) {
          targetSheet.deleteRow(i + 1);
          return ContentService.createTextOutput(JSON.stringify({
            success: true,
            message: "Data siswa berhasil dihapus dari tab [" + sheetName + "]"
          })).setMimeType(ContentService.MimeType.JSON);
        }
      }

      return ContentService.createTextOutput(JSON.stringify({
        success: false,
        message: "Data tidak ditemukan di tab " + sheetName
      })).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === "clearAll") {
      if (contents.allSheets) {
        var allSheets = ss.getSheets();
        for (var k = 0; k < allSheets.length; k++) {
          var lastRow = allSheets[k].getLastRow();
          if (lastRow > 1) allSheets[k].deleteRows(2, lastRow - 1);
        }
        return ContentService.createTextOutput(JSON.stringify({
          success: true,
          message: "Seluruh data siswa di SEMUA tab mata pelajaran berhasil dihapus."
        })).setMimeType(ContentService.MimeType.JSON);
      } else {
        var clearSheet = ss.getSheetByName(sheetName);
        if (clearSheet && clearSheet.getLastRow() > 1) {
          clearSheet.deleteRows(2, clearSheet.getLastRow() - 1);
        }
        return ContentService.createTextOutput(JSON.stringify({
          success: true,
          message: "Seluruh data siswa pada tab [" + sheetName + "] berhasil dihapus."
        })).setMimeType(ContentService.MimeType.JSON);
      }
    }

    var sheet = getOrCreateSheet(ss, sheetName);
    var timestamp = contents.timestamp || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
    var nama = contents.studentName || contents.nama || "Tanpa Nama";
    var kelas = contents.className || contents.kelas || "V";
    var noAbsen = contents.absenNumber || contents.noAbsen || "-";
    var tglLahir = contents.birthDate || contents.tglLahir || "-";
    var benar = contents.correctCount !== undefined ? contents.correctCount : (contents.benar || 0);
    var salah = contents.incorrectCount !== undefined ? contents.incorrectCount : (contents.salah || 0);
    var nilai = contents.score !== undefined ? contents.score : (contents.nilai || 0);
    var status = contents.status || (Number(nilai) >= 75 ? "Lulus" : "Belum Lulus");
    var mapel = contents.mataPelajaran || "Pendidikan Agama Islam & BP";
    var sekolah = contents.sekolah || "SD NEGERI 2 LOLOAN TIMUR";

    sheet.appendRow([timestamp, nama, kelas, noAbsen, tglLahir, benar, salah, nilai, status, mapel, sekolah]);

    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      message: "Nilai berhasil disimpan ke Google Spreadsheet tab [" + sheetName + "]"
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}`;
