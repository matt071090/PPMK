// Satu sheet untuk BOM (3.7) dan BOM Mapping (3.8): header dan komponen dalam satu tabel.
// Satu daftar kolom (spec) dipakai dua kali: export Excel 1 sheet (flatRows) dan mapping ke JSON Service Layer (toSlJson).
// Setiap kolom: label = judul kolom di Excel; h / l = kunci kolom hasil query untuk baris Header / baris Komponen (null = kosong);
// hf / lf = nama field Service Layer untuk baris Header / Komponen (null = kolom ini tidak dikirim di baris itu);
// num = nilai angka; hen / len = pemetaan teks di sheet ke nilai enum SL (label -> nilai SL).
// Aturan baris: "Header" membuka satu dokumen; baris "Komponen" di bawahnya masuk ke dokumen itu (urutan baris, bukan kunci).

const C = (label, h, l, hf, lf, o = {}) => ({ label, h: h ?? null, l: l ?? null, hf: hf ?? null, lf: lf ?? null, ...o });

// Nama di belakang kode untuk dropdown (kode - nama), sama dengan tampilan di data query. Kode tanpa nama ditampilkan apa adanya.
export const DD_NAMES = {
  U_Type: { "4": "Item", "290": "Resource", "-18": "Text" },   // tipe komponen (ITT1 / UDO BOM Mapping)
  // kolom Y/N (U_UseFthrWhs, U_PrncpInput, U_ST_ProductSet) sengaja tanpa nama: pilihannya cukup Y dan N
};
const ddItem = (v, names) => names && names[v] !== undefined ? `${v} - ${names[v]}` : String(v);
// huruf kolom Excel dari indeks 0-based (0 = A)
export const colLetter = i => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };

// 3.7 Bill of Material -> ProductTrees (koleksi baris: ProductTreeLines)
export const BOM_SPEC = {
  entity: "ProductTrees", lines: "ProductTreeLines",
  // nama baris komponen diisi rumus dari sheet Item / Resource; kode dropdown: Item, atau Resource bila tipe = resourceValue
  lookup: { code: "Kode komponen", name: "Nama item / deskripsi", type: "Tipe BOM / tipe komponen", resourceValue: "Resource" },
  cols: [
    C("Kode BOM", "BOM Code", "BOM Code", "TreeCode", null),
    C("Tipe BOM / tipe komponen", "BOM Type", "Component Type", "TreeType", "ItemType",
      { hen: { Production: "iProductionTree", Sales: "iSalesTree", Assembly: "iAssemblyTree", Template: "iTemplateTree" },
        len: { Item: "pit_Item", Resource: "pit_Resource", Text: "pit_Text" } }),
    C("No. komponen", null, "No."),
    C("Nama item / deskripsi", "Item Name", "Description"),
    C("Kode komponen", null, "Component", null, "ItemCode"),
    C("Quantity", "Quantity", "Quantity", "Quantity", "Quantity", { num: true }),
    C("UoM", null, "UoM"),
    C("Warehouse", "Whse for Finished Product", "Warehouse", "Warehouse", "Warehouse"),
    C("Issue Method", null, "Issue Method", null, "IssueMethod", { len: { Backflush: "im_Backflush", Manual: "im_Manual" } }),
    C("Price", null, "Price", null, "Price", { num: true }),
    C("Currency", null, "Currency", null, "Currency"),
    C("Price List", "Price List", "Price List", "PriceList", "PriceList", { num: true }),
    C("Project", "Project", null, "Project", null),
    C("Distribution Rule 1", "Distribution Rule 1", "Distribution Rule 1", "DistributionRule", "DistributionRule"),
    C("Distribution Rule 2", "Distribution Rule 2", "Distribution Rule 2", "DistributionRule2", "DistributionRule2"),
    C("Distribution Rule 3", "Distribution Rule 3", "Distribution Rule 3", "DistributionRule3", "DistributionRule3"),
    C("Distribution Rule 4", "Distribution Rule 4", "Distribution Rule 4", "DistributionRule4", "DistributionRule4"),
    C("Distribution Rule 5", "Distribution Rule 5", "Distribution Rule 5", "DistributionRule5", "DistributionRule5"),
    // kolom info saja (tidak dikirim ke SL)
    C("Item ada?", null, "Item Exists"),
    C("Item nonaktif?", null, "Item Inactive"),
    C("Mapping Doc No.", "Mapping Doc No.", null),
    C("Mapping Status", "Mapping Status", null),
    C("Updated", "Updated", null),
  ],
};

// 3.8 BOM Mapping -> STEM_BOMMAP (koleksi baris: STEM_BOMMAPPINGDCollection). Nama field = template 30 (sudah dicocokkan ke $metadata SL).
export const BOM_MAP_SPEC = {
  entity: "STEM_BOMMAP", lines: "STEM_BOMMAPPINGDCollection",
  // nama baris komponen diisi rumus dari sheet Item / Resource; kode dropdown: Item untuk tipe lain, Resource untuk tipe resourceValue
  lookup: { code: "Kode (header: parent / baris: komponen)", name: "Deskripsi", type: "Tipe (header: BOM type / baris: kode tipe)", resourceValue: "290 - Resource" },
  cols: [
    C("Doc No. (info)", "Doc No.", "Doc No.", null, null, { lp: "Doc No." }),
    C("Tipe (header: BOM type / baris: kode tipe)", "U_TreeType", "U_Type", "U_TreeType", "U_Type", { dd: true }),
    C("Kode (header: parent / baris: komponen)", "U_Code", "U_Code", "U_Code", "U_Code"),
    C("Deskripsi", "U_Description", "U_Description", "U_Description", "U_Description"),
    C("Price List", "U_PriceList", "U_PriceList", "U_PriceList", "U_PriceList", { num: true }),
    C("Quantity", "U_Qauntity", "U_Quantity", "U_Qauntity", "U_Quantity", { num: true }),
    C("UoM", "U_UoM", "U_Uom", "U_UoM", "U_Uom"),
    C("Use Father Whse", "U_UseFthrWhs", null, "U_UseFthrWhs", null, { dd: true }),
    C("Warehouse", "U_ToWH", "U_Warehouse", "U_ToWH", "U_Warehouse"),
    C("Distribution Rule (Local)", "U_LOcrCode", "U_LOcrCode", "U_LOcrCode", "U_LOcrCode"),
    C("Distribution Rule 1", "U_OcrCode", "U_OcrCode", "U_OcrCode", "U_OcrCode"),
    C("Distribution Rule 2", "U_OcrCode2", "U_OcrCode2", "U_OcrCode2", "U_OcrCode2"),
    C("Distribution Rule 3", "U_OcrCode3", "U_OcrCode3", "U_OcrCode3", "U_OcrCode3"),
    C("Distribution Rule 4", "U_OcrCode4", "U_OcrCode4", "U_OcrCode4", "U_OcrCode4"),
    C("Distribution Rule 5", "U_OcrCode5", "U_OcrCode5", "U_OcrCode5", "U_OcrCode5"),
    C("Project", "U_Project", "U_Project", "U_Project", "U_Project"),
    C("Remarks", "U_Remarks", null, "U_Remarks", null),
    C("Active Status", "U_Status", null, "U_Status", null, { dd: true }),
    C("Default Route", "U_STEM_DefRoute", null, "U_STEM_DefRoute", null),
    C("Route Description", "U_STEM_RouteDesc", null, "U_STEM_RouteDesc", null),
    C("Produce By", "U_ST_ProduceBy", null, "U_ST_ProduceBy", null, { dd: true }),
    C("Product Set", "U_ST_ProductSet", null, "U_ST_ProductSet", null, { dd: true }),
    C("Father", null, "U_Father", null, "U_Father"),
    C("Child Num", null, "U_ChildNum", null, "U_ChildNum", { num: true }),
    C("Price", null, "U_Price", null, "U_Price", { num: true }),
    C("Currency", null, "U_Currency", null, "U_Currency"),
    C("Line Total", null, "U_LineTotal", null, "U_LineTotal", { num: true }),
    C("Issue Method", null, "U_IssueMthd", null, "U_IssueMthd", { dd: true }),
    C("Notes", null, "U_Notes", null, "U_Notes"),
    C("Comment", null, "U_Comment", null, "U_Comment"),
    C("Principal Input", null, "U_PrncpInput", null, "U_PrncpInput", { dd: true }),
    C("Work Center ID", null, "U_WC_ID", null, "U_WC_ID"),
    C("Line Text", null, "U_LineText", null, "U_LineText"),
    // kolom info saja
    C("Doc Status", "Doc Status", null),
    C("BOM di OITT", "BOM di OITT", null),
    C("Terhubung ke BOM", "Terhubung ke BOM", null),
    C("No. baris", null, "Line"),
  ],
};

// ---------- export Excel 1 sheet ----------
// hdr: array baris header (objek hasil query); linesOf(h): array baris komponen milik header h.
// Hasilnya { rows, rowInfo } untuk xlsxBlob. Baris komponen di-grup (lvl 1) di bawah header; collapsed = grup tertutup saat dibuka.
export function flatRows(spec, hdr, linesOf, collapsed = true, withItems = false) {
  const head = ["Baris", ...spec.cols.map(c => c.label)];
  const rows = [head], rowInfo = [null];
  // withItems: sheet Item ikut diekspor -> nama baris komponen dicari otomatis dari kode (VLOOKUP ke Item, ikut berubah saat kode diganti)
  const li = spec.lookup && withItems ? { code: spec.cols.findIndex(c => c.label === spec.lookup.code), name: spec.cols.findIndex(c => c.label === spec.lookup.name) } : null;
  const HS = { b: true, fill: "E4F5F1" };
  // kolom dd tanpa nama (Y/N): sel ditulis kodenya saja, supaya cocok dengan pilihan dropdown
  const cell = (c, v) => c.dd && !(DD_NAMES[c.h] || DD_NAMES[c.l]) && typeof v === "string" ? v.replace(/ - .*$/, "") : v;
  // sel yang tidak berlaku untuk jenis baris itu (mis. kolom khusus header di baris komponen) diberi warna abu-abu dan dikosongkan
  const GREY = { fill: "D9D9D9" };
  hdr.forEach(h => {
    rows.push(["Header", ...spec.cols.map(c => c.h ? { v: cell(c, h[c.h] ?? ""), s: HS } : { v: "", s: GREY })]); rowInfo.push({});
    linesOf(h).forEach(l => {
      const r = rows.length + 1;   // nomor baris Excel untuk baris komponen ini
      rows.push(["Komponen", ...spec.cols.map((c, k) => li && k === li.name
        ? { f: `IFERROR(VLOOKUP(${colLetter(li.code + 1)}${r},Item!$A:$B,2,FALSE),IFERROR(VLOOKUP(${colLetter(li.code + 1)}${r},Resource!$A:$B,2,FALSE),""))` }
        : c.l ? cell(c, l[c.l] ?? "") : c.lp ? h[c.lp] ?? "" : { v: "", s: GREY })]);
      rowInfo.push({ lvl: 1, hidden: collapsed });
    });
  });
  return { rows, rowInfo };
}

// ---------- dropdown (validation) per kolom ----------
// udfH / udfL: metadata UDF hasil query (array { col, values }) untuk baris Header / Komponen.
// Kolom dengan pilihan tetap (hen / len) memakai daftar kuncinya; kolom dd memakai valid values UDF + nama dari DD_NAMES.
// Daftar digabung untuk kedua sisi. Dropdown inline dilewati kalau melebihi 255 karakter atau berisi koma.
export function flatValidations(spec, udfH, udfL, lastRow) {
  const colName = i => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
  const out = [], skipped = [];
  spec.cols.forEach((c, i) => {
    const items = [];
    // kolom yang ada di baris komponen hanya menampilkan pilihan komponen (len); tipe header (hen) tidak ikut
    if (c.len) items.push(...Object.keys(c.len));
    else if (c.hen) items.push(...Object.keys(c.hen));
    if (c.dd) {
      // kolom yang ada di baris komponen memakai pilihan komponen saja (mis. Item / Resource / Text), bukan tipe header
      const mh = c.h && (udfH || []).find(u => u.col === c.h), ml = c.l && (udfL || []).find(u => u.col === c.l);
      if (ml && ml.values) items.push(...ml.values.map(v => ddItem(v, DD_NAMES[c.l])));
      else if (mh && mh.values) items.push(...mh.values.map(v => ddItem(v, DD_NAMES[c.h])));
    }
    const list = [...new Set(items)];
    if (!list.length) return;
    const f = `"${list.join(",")}"`;
    if (f.length > 255 || list.some(v => v.includes(","))) { skipped.push(c.label); return; }
    // kolom A = Baris, jadi kolom spec ke-i ada di kolom ke-(i+1)
    out.push({ sqref: `${colName(i + 1)}2:${colName(i + 1)}${Math.max(lastRow, 2)}`, formula: f });
  });
  return { validations: out, skipped };
}

// ---------- JSON Service Layer dari baris sheet 1 sheet ----------
// rows: array objek, kunci = judul kolom (label) + "Baris" ("Header" / "Komponen"), seperti hasil baca sheet.
// Mengembalikan { payloads, errors }. payloads: [{ <field header>, [lines]: [{ <field baris> }] }] siap dikirim lewat Service Layer.
// Kolom kosong tidak dikirim. Angka dikonversi. Nilai teks dengan enum dipetakan ke nilai SL; nilai tak dikenal dilaporkan.
export function toSlJson(rows, spec) {
  const payloads = [], errors = [];
  let cur = null;
  const val = (c, v, side) => {
    const en = side === "h" ? c.hen : c.len;
    let x = v;
    if (c.dd) x = String(x).replace(/ - .*$/, "");   // dropdown "4 - Item" -> kode "4" yang dikirim
    if (en) { if (!(x in en)) throw new Error(`nilai "${x}" tidak dikenal untuk "${c.label}"`); x = en[x]; }
    if (c.num) { const n = Number(x); if (!isFinite(n)) throw new Error(`"${c.label}" harus angka, dapat "${x}"`); return n; }
    return String(x);
  };
  rows.forEach((r, i) => {
    const no = i + 1, kind = r.Baris;
    if (kind === "Header") {
      cur = { [spec.lines]: [] }; payloads.push(cur);
      spec.cols.filter(c => c.hf).forEach(c => {
        const v = r[c.label]; if (v === undefined || v === null || v === "") return;
        try { cur[c.hf] = val(c, v, "h"); } catch (e) { errors.push(`baris ${no}: ${e.message}`); }
      });
    } else if (kind === "Komponen") {
      if (!cur) { errors.push(`baris ${no}: komponen tanpa header di atasnya`); return; }
      const line = {};
      spec.cols.filter(c => c.lf).forEach(c => {
        const v = r[c.label]; if (v === undefined || v === null || v === "") return;
        try { line[c.lf] = val(c, v, "l"); } catch (e) { errors.push(`baris ${no}: ${e.message}`); }
      });
      cur[spec.lines].push(line);
    }
  });
  return { payloads, errors };
}
