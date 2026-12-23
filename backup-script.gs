// Rachie's Goals backup. Lives in a Google Sheet: Extensions > Apps Script.
// Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
// The web app link is the only key to this data, so share it only with Rachie.
const HEAD = ['Date', 'Store', 'Type', 'Item', 'Amount', 'Deleted', 'Id', 'Updated'];
const TYPES = {g: 'Groceries', o: 'Other', t: 'Tax'};

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.more) return reply(keepMore(data.more, data.rows, data.pull));
    const sheet = getSheet();
    const sent = data.entries || [];
    const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, HEAD.length).getValues() : [];
    const at = {};
    rows.forEach((r, i) => { at[r[6]] = i; });
    let changed = false;
    sent.forEach(x => {
      const i = at[x.id];
      if (i !== undefined && Number(rows[i][7]) >= x.updated) return;
      const row = [x.date, x.store, TYPES[x.kind], x.name || '', x.cents / 100, x.deleted ? 'yes' : '', x.id, String(x.updated)];
      if (i === undefined) { at[x.id] = rows.length; rows.push(row); } else rows[i] = row;
      changed = true;
    });
    if (changed) {
      const range = sheet.getRange(2, 1, rows.length, HEAD.length);
      // Everything but Amount is plain text, so dates and names stay exactly as typed.
      range.setNumberFormats(rows.map(() => ['@', '@', '@', '@', '$#,##0.00', '@', '@', '@']));
      range.setValues(rows.map(r => r.map(v => typeof v === 'string' && /^[=+']/.test(v) ? "'" + v : v)));
      SpreadsheetApp.flush();
    }
    const kinds = {Groceries: 'g', Other: 'o', Tax: 't'};
    return reply({ok: true, entries: rows.filter(r => r[6]).map(r => ({
      date: r[0], store: r[1], kind: kinds[r[2]], name: r[3], cents: Math.round(r[4] * 100),
      deleted: r[5] === 'yes', id: r[6], updated: Number(r[7])
    }))});
  } catch (err) {
    return reply({ok: false});
  } finally {
    lock.releaseLock();
  }
}

// Everything besides groceries. The app says which tab each item goes on and what its columns are,
// so new parts of the app get their own tabs here without changing this script.
// The Data column is what the app reads back; the rest is for people.
const META = ['Deleted', 'Id', 'Updated', 'Data'];
function keepMore(sent, rows, pull) {
  const book = SpreadsheetApp.getActiveSpreadsheet(), tabs = {}, saved = [], more = [];
  sent.forEach((x, i) => {
    // An app from before this script sends only workouts, with no rows.
    const row = rows ? rows[i] : {tab: 'Exercise', cells: {Date: x.date, Workout: x.name, Miles: x.mi / 100, Minutes: x.mins || ''}};
    const cells = Object.assign({}, row.cells, {Deleted: x.deleted ? 'yes' : '', Id: x.id, Updated: String(x.updated), Data: JSON.stringify(x)});
    (tabs[row.tab] = tabs[row.tab] || []).push(cells);
  });
  Object.keys(tabs).forEach(name => {
    if (name === 'Items') return;   // groceries only
    let sheet = book.getSheetByName(name);
    if (!sheet) {
      sheet = book.insertSheet(name, book.getSheets().length);
      sheet.setFrozenRows(1);
    }
    let head = headOf(sheet);
    const had = head.length;
    // A new tab gets its columns here, and an older tab gets any it is missing at the end.
    tabs[name].forEach(c => Object.keys(c).filter(k => META.indexOf(k) < 0).concat(META).forEach(k => { if (head.indexOf(k) < 0) head.push(k); }));
    if (head.length > had) {
      const extra = head.length - sheet.getMaxColumns();
      if (extra > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), extra);
      sheet.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    }
    const old = rowsOf(sheet, head.length), id = head.indexOf('Id'), updated = head.indexOf('Updated');
    const at = {}, fresh = [];
    old.forEach((r, i) => { at[r[id]] = i; });
    const write = (first, list) => {
      const need = first + list.length - 1 - sheet.getMaxRows();
      if (need > 0) sheet.insertRowsAfter(sheet.getMaxRows(), need);
      const range = sheet.getRange(first, 1, list.length, head.length);
      // Everything but numbers is plain text, so dates and words stay exactly as typed.
      range.setNumberFormats(list.map(r => r.map(v => typeof v === 'number' ? 'General' : '@')));
      range.setValues(list.map(r => r.map(v => typeof v === 'string' && /^[=+']/.test(v) ? "'" + v : v)));
    };
    tabs[name].forEach(c => {
      const i = at[c.Id];
      if (i === undefined) fresh.push(head.map(k => k in c ? c[k] : ''));
      else if (Number(old[i][updated]) < Number(c.Updated)) write(i + 2, [head.map((k, n) => k in c ? c[k] : old[i][n])]);
    });
    if (fresh.length) write(old.length + 2, fresh);
    tabs[name].forEach(c => saved.push(c.Id));
  });
  SpreadsheetApp.flush();
  if (pull) book.getSheets().forEach(sheet => {
    const head = headOf(sheet), data = head.indexOf('Data');
    if (data < 0 || head.indexOf('Id') < 0) return;
    rowsOf(sheet, head.length).forEach(r => { if (r[data]) more.push(JSON.parse(r[data])); });
  });
  return {ok: true, more: more, saved: saved};
}
function headOf(sheet) {
  const width = sheet.getLastColumn();
  return width ? sheet.getRange(1, 1, 1, width).getValues()[0].map(String) : [];
}
function rowsOf(sheet, width) {
  const count = sheet.getLastRow() - 1;
  return count > 0 ? sheet.getRange(2, 1, count, width).getValues() : [];
}
function getSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName('Items');
  if (!sheet) {
    sheet = book.insertSheet('Items', 0);
    sheet.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}
function reply(x) {
  return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
}
