/**
 * Dashboard - Google Sheets Backend
 * Bound to spreadsheet:
 * 1cZ-UoJhz8_IA9x9aNXnzRG4XMXh-kH8MLzwN7lFd2Yc
 *
 * JSONP endpoint for the Dashboard frontend.
 */

const SPREADSHEET_ID = '1cZ-UoJhz8_IA9x9aNXnzRG4XMXh-kH8MLzwN7lFd2Yc';

function getDashboardSpreadsheet_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('مدیریت تولید')
    .addItem('🔄 به‌روزرسانی لیست پروژه‌ها', 'refreshProjectList')
    .addToUi();
}

function doGet(e) {
  var callback = e && e.parameter ? String(e.parameter.callback || '') : '';

  try {
    var ss = getDashboardSpreadsheet_();
    var shouldSync = !!(e && e.parameter && e.parameter.sync === '1');

    if (shouldSync) refreshProjectList(true);

    var listSheet = ss.getSheetByName('List') || ss.getSheetByName('داشبورد');
    if (!listSheet) {
      return jsonOut_({ ok: false, error: 'شیت List پیدا نشد.' }, callback);
    }

    var sheetGids = {};
    ss.getSheets().forEach(function(sheet) {
      sheetGids[sheet.getName().trim()] = sheet.getSheetId();
    });

    var values = listSheet.getDataRange().getDisplayValues();
    var headers = values.length ? values[0] : [];
    var projects = [];

    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var code = String(row[0] || '').trim();
      var title = String(row[1] || '').trim();

      if (!code && !title) continue;
      if (code === 'مجموع' || code === 'جمع کل') continue;

      var obj = {};
      for (var c = 0; c < headers.length; c++) {
        var key = String(headers[c] || '').trim();
        if (key) obj[key] = row[c];
      }

      if (sheetGids[code] !== undefined) {
        obj.gid = sheetGids[code];
        obj.sheetUrl = ss.getUrl() + '#gid=' + sheetGids[code];
      }

      projects.push(obj);
    }

    return jsonOut_({
      ok: true,
      synced: shouldSync,
      updatedAt: new Date().toISOString(),
      spreadsheetUrl: ss.getUrl(),
      projects: projects,
      operators: readOperatorsSet_(ss)
    }, callback);

  } catch (err) {
    return jsonOut_({
      ok: false,
      error: String(err && err.message ? err.message : err)
    }, callback);
  }
}

function jsonOut_(payload, callback) {
  var json = JSON.stringify(payload);

  if (callback && /^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback)) {
    return ContentService
      .createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

function readOperatorsSet_(ss) {
  var result = {
    designer: [],
    patternMaker: [],
    sampleMaker: [],
    cutter: [],
    sewer: []
  };

  var setSheet = ss.getSheetByName('set');
  if (!setSheet) return result;

  var rows = setSheet.getDataRange().getDisplayValues();
  if (rows.length < 2) return result;

  var headers = rows[0].map(function(h) {
    return String(h).replace(/\s+|\u200c/g, '');
  });

  var mapCol = function(idx, targetKey) {
    if (idx < 0) return;

    for (var r = 1; r < rows.length; r++) {
      var name = String(rows[r][idx] || '').trim();
      if (name && result[targetKey].indexOf(name) === -1) {
        result[targetKey].push(name);
      }
    }
  };

  headers.forEach(function(h, i) {
    if (h.indexOf('طراح') !== -1) mapCol(i, 'designer');
    else if (h.indexOf('الگو') !== -1) mapCol(i, 'patternMaker');
    else if (h.indexOf('نمونه') !== -1) mapCol(i, 'sampleMaker');
    else if (h.indexOf('برش') !== -1) mapCol(i, 'cutter');
    else if (h.indexOf('دوزند') !== -1 || h.indexOf('دوخت') !== -1) {
      mapCol(i, 'sewer');
    }
  });

  return result;
}

/**
 * Rebuilds List from project sheets.
 * Preserves manually maintained K and M values.
 */
function refreshProjectList(silent) {
  var ss = getDashboardSpreadsheet_();
  var listSheet = ss.getSheetByName('List');

  if (!listSheet) {
    if (!silent) SpreadsheetApp.getUi().alert('شیت با نام "List" پیدا نشد!');
    return;
  }

  var excluded = ['List', 'داشبورد مدیریتی', 'داشبورد', 'form', 'set'];
  var manualMap = {};
  var lastRow = listSheet.getLastRow();

  if (lastRow > 1) {
    listSheet.getRange(2, 1, lastRow - 1, 13).getDisplayValues().forEach(function(row) {
      var code = String(row[0] || '').trim();
      if (code) {
        manualMap[code] = {
          stdSewEnd: row[10] || '',
          serregaliDate: row[12] || ''
        };
      }
    });

    listSheet.getRange(2, 1, lastRow - 1, 15).clearContent();
  }

  var output = [];

  ss.getSheets().forEach(function(sheet) {
    var name = sheet.getName().trim();
    if (excluded.indexOf(name) !== -1) return;

    var grid = sheet.getDataRange().getDisplayValues();
    if (!grid.length) return;

    var pick = function(labels) {
      for (var r = 0; r < grid.length; r++) {
        for (var c = 1; c < grid[r].length; c++) {
          var text = String(grid[r][c]).replace(/:/g, '').trim();
          if (labels.indexOf(text) !== -1) {
            var value = String(grid[r][c - 1]).trim();
            if (value) return value;
          }
        }
      }
      return '';
    };

    var code = pick(['کد']) || name;
    var title = pick(['عنوان']);
    var qtyRaw = pick(['تعداد']).replace(/,/g, '');
    var qty = qtyRaw && !isNaN(Number(qtyRaw)) ? Number(qtyRaw) : '';

    var d = {
      title: title,
      patternStart: pick(['شروع الگو سازی', 'شروع الگوسازی']),
      sampleStart: pick(['شروع نمونه دوزی', 'شروع نمونه‌دوزی']),
      managerApproved: pick(['تاریخ تایید توسط مدیر', 'تاریخ تأیید مدیر', 'تاریخ تایید طرح']),
      sentToCut: pick(['تاریخ ارسال به برش']),
      cutEnd: pick(['پایان برش']),
      sewStart: pick(['شروع دوخت']),
      sewEnd: pick(['پایان دوخت']),
      packStart: pick(['شروع بسته بندی', 'شروع بسته‌بندی', 'شزوع بسته بندی']),
      packEnd: pick(['پایان بسته بندی', 'پایان بسته‌بندی']),
      warehouse: pick(['ارسال به انبار'])
    };

    var stage = 'تعریف شده';
    if (d.warehouse) stage = 'ارسال به انبار';
    else if (d.packEnd) stage = 'پایان بسته‌بندی';
    else if (d.packStart) stage = 'در حال بسته‌بندی';
    else if (d.sewEnd) stage = 'پایان دوخت';
    else if (d.sewStart) stage = 'در حال دوخت';
    else if (d.cutEnd) stage = 'آماده دوخت';
    else if (d.sentToCut) stage = 'ارسال به برش';
    else if (d.managerApproved) stage = 'تایید مدیر';
    else if (d.sampleStart) stage = 'نمونه دوزی';
    else if (d.patternStart) stage = 'الگو سازی';

    var manual = manualMap[code] || { stdSewEnd: '', serregaliDate: '' };
    var stdSewEnd = pick(['استاندارد پایان دوخت', 'پایان استاندارد دوخت']) || manual.stdSewEnd;
    var serregali = pick(['تاریخ ارسال سررگالی']) || manual.serregaliDate;

    output.push({
      sortKey: parseInt(code, 10) || 999999,
      row: [
        code,
        title,
        pick(['طراح']),
        pick(['الگو ساز', 'الگوساز']),
        pick(['نمونه دوز', 'نمونه‌دوز']),
        pick(['برشکار']),
        d.cutEnd,
        qty,
        pick(['دوزنده']),
        d.sewStart,
        stdSewEnd,
        d.sewEnd,
        serregali,
        stage,
        '=HYPERLINK("#gid=' + sheet.getSheetId() + '", "🔍 مشاهده شیت")'
      ]
    });
  });

  output.sort(function(a, b) { return a.sortKey - b.sortKey; });

  if (output.length) {
    listSheet.getRange(2, 1, output.length, 15)
      .setValues(output.map(function(item) { return item.row; }));
  }

  SpreadsheetApp.flush();

  if (!silent) {
    SpreadsheetApp.getUi().alert('لیست پروژه‌ها با موفقیت به‌روزرسانی شد.');
  }
}

/**
 * Safe read-only connection test.
 * Run manually once in Apps Script editor to authorize access.
 */
function testSpreadsheetConnection() {
  var ss = getDashboardSpreadsheet_();

  var result = {
    connected: true,
    spreadsheetName: ss.getName(),
    spreadsheetUrl: ss.getUrl(),
    sheets: ss.getSheets().map(function(sheet) {
      return {
        name: sheet.getName(),
        gid: sheet.getSheetId(),
        rows: sheet.getLastRow(),
        columns: sheet.getLastColumn()
      };
    })
  };

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}
