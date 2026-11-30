import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { xlsxBlob } from "../../main/resources/static/js/xlsx.js";

const jsdomPath = process.env.JSDOM_PATH || "C:/tmp/pd-test-nm/node_modules/jsdom/lib/api.js";
const { JSDOM } = await import(jsdomPath).catch(() => ({}));
const skip = !JSDOM && "jsdom tidak tersedia";

const fixture = {
  users: [
    { branch: "CV-Trading", firstName: "Rina", lastName: "-", userWeb: "rina", aplikasi: "iFlocs" },
    ...Array.from({ length: 10 }, (_, i) => ({
      branch: "CV-Komersial", firstName: "Budi", lastName: "-",
      userWeb: `budi${String(10 - i).padStart(2, "0")}`, aplikasi: "iReapBiz"
    }))
  ]
};

async function render(t, fetchData, sapData, employees) {
  const dom = new JSDOM("<!doctype html><article></article>");
  const oldFetch = globalThis.fetch;
  globalThis.document = dom.window.document;
  globalThis.fetch = fetchData;
  t.after(() => {
    globalThis.fetch = oldFetch;
    delete globalThis.document;
    dom.window.close();
  });
  const { PAGES } = await import("../../main/resources/static/js/pages/general.js");
  const { flushMounts, resetExports, exportOf, exportRows } = await import("../../main/resources/static/js/ui.js");
  resetExports();
  const page = sapData ? PAGES.users : PAGES["sales-employee"];
  const empty = { columns: [], rows: [] };
  const data = sapData || { employees: employees || empty, slp: empty };
  document.querySelector("article").innerHTML = page.render(data, await page.loadTeam?.()) + (page.renderExtra?.() || "");
  flushMounts();
  await new Promise(resolve => setImmediate(resolve));
  return { dom, exportOf, exportRows };
}

test("OHEM mengurutkan per branch dan User Web, menghitung ringkasan, serta membatasi kolom", { skip }, async t => {
  const { exportOf } = await render(t, async url => {
    assert.equal(url, "data/ppmk-web-users.json");
    return { ok: true, json: async () => fixture };
  });
  const sections = [...document.querySelectorAll("h2[id]")];
  assert.deepEqual(sections.map(el => [el.id, el.querySelector(".no").textContent]), [["sales", "1.4.1"], ["web-users", "1.4.2"]]);
  assert.equal(document.querySelector("#employees, .placeholder"), null);
  const anchor = document.querySelector('#web-users [data-anchor="web-users"]');
  assert.equal(document.getElementById(anchor.dataset.anchor), sections[1]);
  const labels = [...document.querySelectorAll("#web-users-data .kpi")].map(el => [el.lastChild.textContent, el.firstChild.textContent]);
  assert.deepEqual(Object.fromEntries(labels), { "CV-Komersial": "10", "CV-Trading": "1", iReapBiz: "10", iFlocs: "1" });
  const headers = [...document.querySelectorAll("#web-users-list th")].map(el => el.textContent);
  assert.deepEqual(headers, ["Branch", "First Name", "Last Name", "User Web", "Aplikasi"]);
  const rows = [...document.querySelectorAll("#web-users-list tbody tr")];
  assert.equal(rows.length, 10);
  assert.equal(rows[0].cells[2].textContent, "-");
  assert.equal(rows[0].cells[3].textContent, "budi01");
  assert.equal(rows[9].cells[3].textContent, "budi10");
  assert.equal(exportOf("web-users-list").rows.length, 11);
  assert.equal(exportOf("web-users-list").validations, undefined);
});

test("Employee Master Data tetap masuk ekspor halaman saat ada data", { skip }, async t => {
  const employees = { columns: ["empID", "firstName", "Active"], rows: [[1, "Nama Karyawan", "Y"]] };
  const { exportOf, exportRows } = await render(t, async () => ({ ok: true, json: async () => fixture }), null, employees);
  assert.equal(document.querySelector("#employees, #emp-t"), null);
  assert.equal(document.querySelector(".kpi b").textContent, "1");
  const button = document.querySelector('[hidden] [data-export][data-title="Employee Master Data"]');
  const { sheets: [sheet] } = exportOf(button.dataset.export);
  assert.equal(sheet.name, "Employee Master Data");
  assert.deepEqual(exportRows(sheet.cols, sheet.rows)[1].slice(0, 2), [1, "Nama Karyawan"]);
});

test("OHEM menerapkan filter, pencarian dan paging sebelum ekspor", { skip }, async t => {
  const { dom, exportOf } = await render(t, async () => ({ ok: true, json: async () => fixture }));
  const block = document.querySelector("#web-users-data");
  const query = selector => block.querySelector(selector);
  const set = (el, value, action) => {
    el.value = value;
    el.dispatchEvent(new dom.window.Event(action));
  };
  const size = query("[data-page-size]");
  assert.deepEqual([...size.options].map(el => el.textContent), ["10", "25", "50", "100", "Semua"]);
  query("[data-page-next]").click();
  assert.match(query("tbody").textContent, /rina/);
  set(query('select[aria-label="Filter Branch"]'), "CV-Komersial", "change");
  assert.equal(query("[data-page-status]").textContent, "Halaman 1 / 1");
  const app = query('select[aria-label="Filter aplikasi"]');
  assert.deepEqual([...app.options].map(el => el.textContent), ["Semua aplikasi", "iReapBiz", "iFlocs"]);
  set(app, "iFlocs", "change");
  assert.equal(exportOf("web-users-list").rows.length, 0);
  assert.equal(block.querySelectorAll(".kpi").length, 0);
  set(app, "iReapBiz", "change");
  set(query("input[type=search]"), "BUDI07", "input");
  const counts = [...block.querySelectorAll(".kpi b")].map(el => el.textContent);
  assert.deepEqual(counts, ["1", "1"]);
  assert.deepEqual(exportOf("web-users-list").rows.map(row => row.userWeb), ["budi07"]);
  set(query('select[aria-label="Filter Branch"]'), "CV-Trading", "change");
  assert.match(query("tbody").textContent, /Tidak ada data/);
  set(query("input[type=search]"), "", "input");
  set(query('select[aria-label="Filter Branch"]'), "", "change");
  set(app, "", "change");
  set(size, "0", "change");
  assert.equal(block.querySelectorAll("tbody tr").length, 11);
});

test("OHEM menampilkan pesan saat data statis gagal dimuat", { skip }, async t => {
  await render(t, async () => ({ ok: false, status: 404 }));
  assert.match(document.querySelector('[role="alert"]').textContent, /Gagal memuat data User Web/);
});


test("SAP B1 menggabungkan badge Branch, menyembunyikan akun sistem, dan mengekspor seluruh halaman", { skip }, async t => {
  const hidden = ["ALERTSVC", "b1I", "edsuser", "support", "workflow", "MANAGER", "interface", "iflocs03"];
  const extra = Array.from({ length: 8 }, (_, i) => `QA-${i + 1}`);
  const codes = [...hidden, "AP-STF10", "QA-SAP", "AP-STF1", ...extra];
  const sapData = {
    users: { columns: ["USER_CODE", "U_NAME", "SUPERUSER", "Locked", "Branches", "LastLogin"],
      rows: codes.map(code => [code, "Nama SAP", "N", "Y", code === "QA-SAP" ? "CV-NONR" : "CV-KOMERSIAL|CV-TRADING|cv-trading", "2026-11-30"]) },
    branches: { columns: ["User Code", "Branch"], rows: codes.map(code => [code, "CV-Trading"]) }
  };
  const { dom, exportOf, exportRows } = await render(t, async url => {
    assert.equal(url, "data/ppmk-users.json");
    return { ok: true, json: async () => ({ users: [
      { code: "ap-stf1", name: "Nama tim", trading: true, komersial: true },
      { code: "AR-STF2", name: "AR-STF2", trading: null, komersial: null },
      { code: "ap-stf2", name: "Nama belum di SAP", trading: false, komersial: true },
      { code: "INTERFACE", name: "Akun sistem", trading: true },
      { code: "IFLOCS03", name: "Akun sistem", komersial: true }
    ] }) };
  }, sapData);
  const expected = ["AP-STF1", "ap-stf2", "AP-STF10", "AR-STF2", ...extra, "QA-SAP"];
  const query = selector => document.querySelector(selector);
  const rows = () => [...document.querySelectorAll("tbody tr")];
  const headers = ["User Code", "Nama", "Superuser", "Dikunci", "Branch"];
  assert.deepEqual([...document.querySelectorAll("th")].map(th => th.textContent), headers);
  assert.deepEqual(rows().map(row => row.cells[0].textContent), expected.slice(0, 10));
  assert.deepEqual([...rows()[0].cells[4].querySelectorAll(".tag")].map(tag => tag.textContent), ["Trading", "Komersial"]);
  assert.equal(rows()[1].cells[4].textContent, "Komersial");
  assert.deepEqual([...rows()[3].cells].slice(1).map(td => td.textContent), ["AR-STF2", "—", "—", "belum diisi"]);
  const size = query("[data-page-size]");
  assert.deepEqual([...size.options].map(option => option.textContent), ["10", "25", "50", "100", "Semua"]);
  assert.equal(query("[data-page-status]").textContent, "Halaman 1 / 2");
  assert.equal(query("[data-page-prev]").disabled, true);
  query("[data-page-next]").click();
  assert.equal(query("[data-page-status]").textContent, "Halaman 2 / 2");
  assert.equal(query("[data-page-next]").disabled, true);
  assert.deepEqual(rows().map(row => row.cells[0].textContent), expected.slice(10));
  assert.equal(rows().at(-1).cells[4].textContent, "Non R");
  assert.equal(query(".src").textContent,
    "8 akun sistem disembunyikan: AlertSvc, B1i, EDsUser, Support, Workflow, manager, INTERFACE, IFLOCS03");
  assert.deepEqual([...document.querySelectorAll("h2[id]")].map(el => el.id), ["users"]);
  assert.equal(query("#web-users-data"), null);
  assert.equal(exportOf("web-users-list"), undefined);
  assert.equal(document.querySelectorAll("[data-export]").length, 1);
  const { sheets } = exportOf(query("[data-export]").dataset.export);
  assert.match(query("[data-export]").textContent, /Excel \(1 sheet\)/);
  assert.deepEqual(sheets.map(sheet => [sheet.name, !!sheet.hidden]), [["Users", false], ["Pilihan Branch", true]]);
  assert.deepEqual(sheets[0].rows.map(row => row.USER_CODE), expected);
  const exported = exportRows(sheets[0].cols, sheets[0].rows);
  assert.deepEqual(exported[0], headers);
  assert.deepEqual(exported[1], ["AP-STF1", "Nama SAP", "Tidak", "Ya", "Trading, Komersial"]);
  assert.deepEqual(exported[2], ["ap-stf2", "Nama belum di SAP", "", "", "Komersial"]);
  assert.deepEqual(exported[4], ["AR-STF2", "AR-STF2", "", "", ""]);
  const file = await xlsxBlob(sheets.map(({ cols, rows, ...sheet }) => ({ ...sheet, rows: cols ? exportRows(cols, rows) : rows }))).arrayBuffer();
  const parser = new dom.window.DOMParser();
  const raw = Buffer.from(file).toString("utf8");
  const xmlSheets = [...raw.matchAll(/<worksheet\b[\s\S]*?<\/worksheet>/g)]
    .map(([xml]) => parser.parseFromString(xml, "application/xml"));
  assert.equal(xmlSheets.length, 2);
  assert.ok(xmlSheets.every(sheet => !sheet.querySelector("parsererror")));
  const list = xmlSheets[0].querySelector("dataValidation");
  assert.equal(list.getAttribute("type"), "list");
  assert.equal(list.getAttribute("allowBlank"), "1");
  const branchHeader = [...xmlSheets[0].querySelectorAll('row[r="1"] c')].find(cell => cell.textContent === "Branch");
  const branchCol = branchHeader.getAttribute("r").replace(/1$/, "");
  assert.equal(list.getAttribute("sqref"), `${branchCol}2:${branchCol}500`);
  assert.equal(list.querySelector("formula1").textContent, "'Pilihan Branch'!$A$1:$A$7");
  const options = [...xmlSheets[1].querySelectorAll("sheetData c")].map(cell => cell.textContent);
  assert.deepEqual(options, ["Trading", "Komersial", "Non R", "Trading, Komersial", "Trading, Non R", "Komersial, Non R", "Trading, Komersial, Non R"]);
  for (const row of exported.slice(1)) assert.ok(row[4] === "" || options.includes(row[4]), row[4]);
  assert.equal(xmlSheets[1].querySelector("dataValidation"), null);
  query("[data-page-prev]").click();
  assert.equal(rows().length, 10);
  size.value = "0";
  size.onchange();
  assert.deepEqual(rows().map(row => row.cells[0].textContent), exported.slice(1).map(row => row[0]));
  assert.deepEqual(sapData.users.rows.map(row => row[0]), codes);
  assert.deepEqual(sapData.branches.rows.map(row => row[0]), codes);
});

test("daftar PIC Schedule memuat empat kode tambahan dengan assignment null", async () => {
  const path = "../../main/resources/static/";
  const { users } = JSON.parse(await readFile(new URL(path + "data/ppmk-users.json", import.meta.url), "utf8"));
  const source = await readFile(new URL(path + "js/pages/schedule.js", import.meta.url), "utf8");
  const { mergeUsers, picOptions } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
  const codes = ["AR-STF2", "HO-WHS1", "MKT-STF3", "RPB-ADM1"];
  assert.equal(users.length, 22);
  assert.deepEqual(users.filter(user => codes.includes(user.code)),
    codes.map(code => ({ code, name: code, trading: null, komersial: null })));
  const options = picOptions(mergeUsers([], users, false));
  assert.deepEqual(options.filter(option => codes.includes(option.label)).map(({ value, label }) => ({ value, label })),
    codes.map(code => ({ value: "PPMK:" + code, label: code })));
});
