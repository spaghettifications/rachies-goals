// Rachie's Goals backup. Lives in a Google Sheet: Extensions > Apps Script.
// Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
// The web app link is the only key to this data, so share it only with Rachie.
const HEAD = ['Date', 'Store', 'Type', 'Item', 'Amount', 'Deleted', 'Id', 'Updated'];
const TYPES = {g: 'Groceries', o: 'Other', t: 'Tax'};

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getSheet();
    const sent = JSON.parse(e.postData.contents).entries || [];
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
