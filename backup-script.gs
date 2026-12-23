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
    if (data.more) return reply({ok: true, more: keepMore(data.more, data.pull)});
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

// Exercise and Calories, each on a tab of its own. The Data column is what the app reads back; the rest is for people.
const TABS = {
  Exercise: {types: ['workout', 'list'], head: ['Date', 'Workout', 'Minutes'],
    row: x => x.type === 'list' ? ['', 'Her list: ' + x.names.join(', '), ''] : [x.date, x.name, x.mins || '']},
  Calories: {types: ['food'], head: ['Date', 'Food', 'Calories'], row: x => [x.date, x.name || 'Food', x.kcal]}
};
function keepMore(sent, pull) {
  const all = [];
  Object.keys(TABS).forEach(name => {
    const tab = TABS[name], mine = sent.filter(x => tab.types.indexOf(x.type) >= 0);
    if (!mine.length && !pull) return;
    const book = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = book.getSheetByName(name);
    if (!sheet) {
      sheet = book.insertSheet(name, book.getSheets().length);
      sheet.getRange(1, 1, 1, 7).setValues([tab.head.concat(['Deleted', 'Id', 'Updated', 'Data'])]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    const count = sheet.getLastRow() - 1;
    const rows = count > 0 ? sheet.getRange(2, 1, count, 7).getValues() : [];
    const at = {}, fresh = [];
    rows.forEach((r, i) => { at[r[4]] = i; });
    const write = (first, list) => {
      const range = sheet.getRange(first, 1, list.length, 7);
      range.setNumberFormats(list.map(() => ['@', '@', '0', '@', '@', '@', '@']));
      range.setValues(list.map(r => r.map(v => typeof v === 'string' && /^[=+']/.test(v) ? "'" + v : v)));
    };
    mine.forEach(x => {
      const row = tab.row(x).concat([x.deleted ? 'yes' : '', x.id, String(x.updated), JSON.stringify(x)]);
      const i = at[x.id];
      if (i === undefined) fresh.push(row);
      else if (Number(rows[i][5]) < x.updated) { write(i + 2, [row]); rows[i] = row; }
    });
    if (fresh.length) write(rows.length + 2, fresh);
    if (pull) rows.concat(fresh).forEach(r => { if (r[6]) all.push(JSON.parse(r[6])); });
  });
  SpreadsheetApp.flush();
  return all;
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
