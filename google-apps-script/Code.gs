/**
 * Google Apps Script Web App for SG Finance Tracker PWA
 * Free two-way sync between your mobile/web PWA and a Google Sheet.
 *
 * Setup:
 * 1. Create a new Google Sheet.
 * 2. Click Extensions -> Apps Script.
 * 3. Paste this entire file into Code.gs and save.
 * 4. Optional: set SHARED_SECRET below (and enter the same secret in PWA Sync tab).
 * 5. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 6. Copy the Web App URL into the PWA's "Sync & Sheets" tab.
 */

const SHARED_SECRET = ""; // Optional: e.g. "my-secret-passphrase"

function checkSecret_(secret) {
  if (!SHARED_SECRET) return true;
  return String(secret || "") === SHARED_SECRET;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (headers && headers.length) sh.appendRow(headers);
  }
  return sh;
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || "{}");
    if (!checkSecret_(body.secret)) {
      return jsonOut_({ ok: false, error: "Invalid secret" });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (body.action === "append_tx" && body.tx) {
      const tx = body.tx;
      const sh = getOrCreateSheet_(ss, "Transactions", ["ID", "Date", "Type", "Category", "Amount_SGD", "Method", "Note"]);
      sh.appendRow([tx.id, tx.date, tx.type || "expense", tx.category, Number(tx.amount), tx.method || "PayNow", tx.note || ""]);
      return jsonOut_({ ok: true, mode: "append_tx" });
    }

    if (body.action === "push_all" && body.payload) {
      const p = body.payload;

      // 1. Transactions
      const txSh = getOrCreateSheet_(ss, "Transactions", []);
      txSh.clear();
      txSh.appendRow(["ID", "Date", "Type", "Category", "Amount_SGD", "Method", "Note"]);
      (p.transactions || []).forEach(t => {
        txSh.appendRow([t.id, t.date, t.type || "expense", t.category, Number(t.amount), t.method || "PayNow", t.note || ""]);
      });

      // 2. CPF & Profile
      const cpfSh = getOrCreateSheet_(ss, "CPF_Profile", []);
      cpfSh.clear();
      cpfSh.appendRow(["Field", "Value"]);
      cpfSh.appendRow(["Name", p.profile?.name || ""]);
      cpfSh.appendRow(["Age", p.profile?.age || 28]);
      cpfSh.appendRow(["Residency", p.profile?.residency || "Singapore Citizen"]);
      cpfSh.appendRow(["Monthly Gross Salary", p.profile?.monthly_salary_gross || 0]);
      cpfSh.appendRow(["Annual Bonus Months", p.profile?.annual_bonus_months || 0]);
      cpfSh.appendRow(["CPF OA", p.cpf?.oa || 0]);
      cpfSh.appendRow(["CPF SA", p.cpf?.sa || 0]);
      cpfSh.appendRow(["CPF MA", p.cpf?.ma || 0]);

      // 3. Assets & Liabilities
      const assetSh = getOrCreateSheet_(ss, "Assets", []);
      assetSh.clear();
      assetSh.appendRow(["Type", "Name", "Category", "Value_SGD"]);
      (p.assets || []).forEach(a => assetSh.appendRow(["Asset", a.name, a.category, Number(a.value)]));
      (p.liabilities || []).forEach(l => assetSh.appendRow(["Liability", l.name, l.category, -Number(l.value)]));

      // 4. Goals
      const goalSh = getOrCreateSheet_(ss, "Goals", []);
      goalSh.clear();
      goalSh.appendRow(["ID", "Name", "Current_SGD", "Target_SGD", "Target_Date", "Funding_Source"]);
      (p.goals || []).forEach(g => goalSh.appendRow([g.id, g.name, Number(g.current), Number(g.target), g.target_date, g.funding_source || ""]));

      // 5. Raw backup JSON for lossless Pull
      const rawSh = getOrCreateSheet_(ss, "_AppState", []);
      rawSh.clear();
      rawSh.getRange(1, 1).setValue(JSON.stringify(p));
      rawSh.getRange(1, 2).setValue(new Date().toISOString());

      return jsonOut_({ ok: true, mode: "push_all" });
    }

    return jsonOut_({ ok: false, error: "Unknown action" });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doGet(e) {
  try {
    const params = e.parameter || {};
    if (!checkSecret_(params.secret)) {
      return jsonOut_({ ok: false, error: "Invalid secret" });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (params.action === "pull_all") {
      const rawSh = ss.getSheetByName("_AppState");
      if (!rawSh) return jsonOut_({ ok: false, error: "No _AppState sheet yet. Push from PWA first." });
      const raw = rawSh.getRange(1, 1).getValue();
      const payload = raw ? JSON.parse(raw) : null;
      return jsonOut_({ ok: true, payload });
    }
    return jsonOut_({ ok: true, message: "SG Finance Google Sheet sync endpoint is live." });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}
