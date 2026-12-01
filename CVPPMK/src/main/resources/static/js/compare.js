// Mode Bandingkan: halaman dokumentasi yang sama ditampilkan berdampingan, kiri DB sumber, kanan DB tujuan.
// Tiap panel adalah salinan halaman asli (iframe index.html?embed=1[&src=...]) sehingga isi, tab, cari, dan export tetap
// jalan. Perbedaan dihitung dari tabel yang tampil di kedua panel (sejajarkan baris per kunci, bandingkan sel), lalu
// ditandai di kedua panel. Data hanya dibaca: sumber lewat /api/compare/{halaman}?src=..., tujuan lewat /api/section.
// Desain: mockup Bandingkan yang disetujui (bar ringkasan, penandaan sel/baris, filter "Hanya yang beda", sinkron scroll).
import { $, $$, esc } from "./ui.js";

const KEY = "cmp-src";
const ss = {
  get: k => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { } },
  del: k => { try { sessionStorage.removeItem(k); } catch { } }
};
const S = {
  src: ss.get(KEY),          // id sumber ("same:SCHEMA" / "conn:NAMA") kalau mode Bandingkan aktif
  info: null, infoErr: null, // /api/compare/info
  shown: null,               // sumber yang sedang dipakai iframe di layar
  page: null, def: null,
  filter: false, sync: true, tab: "s",
  cur: 0, total: 0, tot: null,
  ready: { s: false, t: false }, err: { s: null, t: null }, at: { s: "", t: "" }
};
let ctx = null, lock = false;
const mq = matchMedia("(max-width: 900px)");
const hhmm = () => new Date().toTimeString().slice(0, 5);
const norm = s => String(s || "").replace(/\s+/g, " ").trim();

export const active = () => !!S.src;

/** Alasan halaman tidak bisa dibandingkan ("" = bisa). */
export function block(id, def) {
  if (id === "ringkasan") return "Halaman Ringkasan tidak dibandingkan.";
  if (!def) return "Halaman ini belum punya data untuk dibandingkan.";
  if (def.static) return "Halaman ini hanya berisi teks, tidak ada data untuk dibandingkan.";
  if (def.sl && !def.withSql) return "Sumber halaman ini Service Layer, tidak bisa dibandingkan.";
  return "";
}
/** Callout di atas halaman biasa saat mode Bandingkan aktif tapi halaman ini tidak bisa dibandingkan. */
export const notComparable = reason => `<div class="callouts"><div class="callout info"><span class="ci">i</span><div class="ct"><b>Tidak dibandingkan</b>${esc(reason)}</div></div></div>`;

const srcInfo = () => (S.info?.sources || []).find(s => s.id === S.src);
const srcLabel = () => srcInfo()?.label || String(S.src || "").replace(/^(same|conn):/, "");
const tgtLabel = () => S.info?.target || "tujuan";

// ---------- init ----------
export function init(c) {
  ctx = c;
  document.body.classList.toggle("cmp-mode", active());
  paintBtn();
  window.addEventListener("message", onMsg);
  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  loadInfo();
}
async function loadInfo() {
  try {
    const r = await fetch("api/compare/info"), d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.message || `HTTP ${r.status}`);
    S.info = d; S.infoErr = null;
  } catch (e) { S.infoErr = e.message; }
  paintBtn(); if ($("#cmp-bar")) renderBar();
}
function paintBtn() {
  const b = $("#cmp-btn"); if (!b) return;
  b.classList.toggle("on", active());
  b.setAttribute("aria-expanded", String(!!$("#cmp-pop")));
  const tg = $(".tg", b);
  if (tg) { tg.hidden = !active(); tg.textContent = active() ? srcLabel() : ""; }
}

// ---------- popover pilih sumber ----------
export function togglePop() {
  if ($("#cmp-pop")) { $("#cmp-pop").remove(); paintBtn(); return; }
  const pop = document.createElement("div");
  pop.id = "cmp-pop"; pop.className = "cmp-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Bandingkan dengan DB lain");
  const list = S.info?.sources || [];
  pop.innerHTML = `<h3>Bandingkan dengan DB lain</h3><p class="ps">Halaman yang sedang dibuka dibandingkan dengan satu DB sumber.</p>
    ${S.infoErr ? `<div class="callout danger" role="alert"><span class="ci">!</span><div class="ct"><b>Error</b>${esc(S.infoErr)}</div></div>` : !S.info ? `<p class="ps">Memuat daftar sumber&hellip;</p>` : `
    <label class="fld"><span>Sumber</span><select id="cmp-src-sel">${list.map(s => `<option value="${esc(s.id)}"${s.id === S.src ? " selected" : ""}>${esc(s.label)}${s.company ? " – " + esc(s.company) : ""}</option>`).join("")}</select></label>
    <div class="fld"><span>Tujuan (tetap)</span><div class="ro"><b class="mono">${esc(S.info.target)}</b><span class="muted">${esc(S.info.targetHost)}</span></div></div>
    <p class="note">Data hanya dibaca. Tidak ada yang diubah di kedua DB.</p>`}
    <div class="act">${active() ? `<button class="t-btn" type="button" data-cmp="off">Matikan</button>` : `<button class="t-btn" type="button" data-cmp="popclose">Batal</button>`}
      ${S.info && list.length ? `<button class="t-btn primary" type="button" data-cmp="apply">${active() ? "Terapkan" : "Bandingkan"}</button>` : ""}</div>`;
  document.body.append(pop); paintBtn();
}
function closePop() { $("#cmp-pop")?.remove(); paintBtn(); }
function apply() {
  const v = $("#cmp-src-sel")?.value; if (!v) return;
  S.src = v; S.shown = null; S.cur = 0; ss.set(KEY, v);
  document.body.classList.add("cmp-mode"); closePop(); ctx.rerender();
}
function off() {
  S.src = null; S.shown = null; ss.del(KEY);
  document.body.classList.remove("cmp-mode"); closePop(); ctx.rerender();
}

// ---------- tampilan ----------
const frameUrl = (id, side) => `index.html?embed=1${side === "s" ? `&src=${encodeURIComponent(S.src)}` : ""}#/${id}`;

export function show(art, id, def) {
  S.page = id; S.def = def; S.cur = 0; S.total = 0; S.tot = null;
  S.ready = { s: false, t: false }; S.err = { s: null, t: null };
  if ($("#cmp-f-s") && S.shown === S.src) {                // iframe sudah ada: cukup pindah halaman
    for (const k of ["s", "t"]) $(`#cmp-f-${k}`).contentWindow.location.hash = `#/${id}`;
    renderBar(); return;
  }
  S.shown = S.src;
  art.innerHTML = `<div class="cmp-wrap" id="cmp-wrap" data-tab="${S.tab}"><div id="cmp-bar" class="cmp-bar"></div>
    <div class="cmp-tabs" role="tablist">${["s", "t"].map(k => `<button type="button" role="tab" data-cmp="tab" data-side="${k}" aria-selected="${S.tab === k}"><span class="role ${k}">${k === "s" ? "SUMBER" : "TUJUAN"}</span><b class="mono">${esc(k === "s" ? srcLabel() : tgtLabel())}</b></button>`).join("")}</div>
    <div class="cmp-panels">${["s", "t"].map(k => `<section class="cmp-panel ${k}" aria-label="${k === "s" ? "Sumber" : "Tujuan"}"><div class="cmp-head"><span class="role ${k}">${k === "s" ? "SUMBER" : "TUJUAN"}</span><b class="db">${esc(k === "s" ? srcLabel() : tgtLabel())}</b><span class="meta" id="cmp-meta-${k}">memuat&hellip;</span></div>
      <iframe class="cmp-frame" id="cmp-f-${k}" title="${k === "s" ? "Sumber" : "Tujuan"} ${esc(k === "s" ? srcLabel() : tgtLabel())}" src="${frameUrl(id, k)}"></iframe></section>`).join("")}</div></div>`;
  renderBar();
}

function renderBar() {
  const bar = $("#cmp-bar"); if (!bar) return;
  const t = S.tot, ready = !!t, bad = S.err.s || S.err.t, none = !ready || !S.total, dis = none ? " disabled" : "";
  const chips = bad ? "" : ready
    ? `<span class="cmp-chip d" title="Sel dengan nilai beda"><b>&ne; ${t.cells}</b> sel beda</span><span class="cmp-chip os"><b>&minus; ${t.os}</b> baris hanya di sumber</span><span class="cmp-chip ot"><b>+ ${t.ot}</b> baris hanya di tujuan</span><span class="cmp-chip same"><b>&check; ${t.same}</b> tabel sama</span>`
    : `<span class="cmp-chip">Menghitung perbedaan&hellip;</span>`;
  const note = S.def && S.def.sld ? `<div class="callout info" style="margin-top:12px"><span class="ci">i</span><div class="ct"><b>Info</b>Bagian License di halaman ini tidak ikut dibandingkan.</div></div>` : "";
  const errBox = side => !S.err[side] ? "" : `<div class="callout danger" role="alert" style="margin-top:12px"><span class="ci">!</span><div class="ct"><b>Error</b>Tidak bisa membaca ${esc(side === "s" ? srcLabel() : tgtLabel())}${side === "t" && S.info?.targetHost ? ` (${esc(S.info.targetHost)})` : side === "s" && srcInfo()?.host ? ` (${esc(srcInfo().host)})` : ""}. Cek koneksi ke server, lalu coba lagi.<br><small>${esc(S.err[side])}</small></div><button class="cbtn" type="button" data-cmp="retry">Coba lagi</button></div>`;
  const same = ready && !S.total && !bad ? `<div class="callout ok" role="status" style="margin-top:12px"><span class="ci">&check;</span><div class="ct"><b>Sama</b>Tidak ada perbedaan di halaman ini antara ${esc(srcLabel())} dan ${esc(tgtLabel())}.</div></div>` : "";
  bar.innerHTML = `<div class="cmp-r"><strong class="cmp-title">Bandingkan <span class="mono s">${esc(srcLabel())}</span> (sumber) dengan <span class="mono t">${esc(tgtLabel())}</span> (tujuan)</strong><span class="cmp-sp"></span>
      <button class="t-btn cmp-desk" type="button" data-cmp="pop">Ganti sumber</button><button class="t-btn" type="button" data-cmp="off">Tutup</button></div>
    <div class="cmp-r cmp-chips">${chips}</div>
    <div class="cmp-r"><button class="t-btn" type="button" data-cmp="prev"${dis}>&larr; Sebelumnya</button><button class="t-btn" type="button" data-cmp="next"${dis}>Berikutnya &rarr;</button>
      <span class="cmp-cnt" id="cmp-cnt" aria-live="polite">${cntText()}</span><span class="cmp-sep cmp-desk"></span>
      <label><input type="checkbox" id="cmp-filter"${S.filter ? " checked" : ""}${ready ? "" : " disabled"}> Hanya yang beda</label>
      <label class="cmp-desk"><input type="checkbox" id="cmp-sync"${S.sync ? " checked" : ""}> Sinkron scroll</label></div>
    <div class="cmp-r cmp-lg" aria-label="Legenda"><i><u class="d">&ne;</u>Nilai beda</i><i><u class="os">&minus;</u>Hanya di sumber</i><i><u class="ot">+</u>Hanya di tujuan</i><i><u class="ph"></u>Tidak ada di sisi ini</i><i><u class="cur"></u>Beda yang dipilih</i></div>
    ${errBox("t")}${errBox("s")}${same}${note}`;
}
const cntText = () => !S.tot ? "…" : !S.total ? "Tidak ada beda" : S.cur ? `Beda ${S.cur} dari ${S.total}` : `${S.total} beda`;

// ---------- pesan dari iframe ----------
function onMsg(e) {
  const m = e.data;
  if (e.origin !== location.origin || !m || m.cmp !== "ready" || m.page !== S.page) return;
  const side = $("#cmp-f-s")?.contentWindow === e.source ? "s" : $("#cmp-f-t")?.contentWindow === e.source ? "t" : null;
  if (!side) return;
  S.ready[side] = true; S.err[side] = m.err || null; S.at[side] = hhmm();
  const meta = $(`#cmp-meta-${side}`); if (meta) meta.textContent = `dibaca ${S.at[side]}`;
  if (S.ready.s && S.ready.t) setTimeout(analyze, 80);
  else renderBar();
}
function analyze() {
  const fs = $("#cmp-f-s"), ft = $("#cmp-f-t"); if (!fs || !ft || !fs.contentDocument || !ft.contentDocument) return;
  if (S.err.s || S.err.t) { S.tot = null; renderBar(); return; }
  try {
    const r = diff(fs.contentDocument, ft.contentDocument);
    S.tot = r.tot; S.total = r.N;
  } catch (e) {
    console.error("Perbandingan gagal", e);
    S.err.t = "Perbandingan gagal dihitung: " + e.message; S.tot = null;
  }
  for (const d of [fs.contentDocument, ft.contentDocument]) {
    d.body.classList.toggle("cmp-filter", S.filter);
    if (!d._cmpBound) { d._cmpBound = true; d.addEventListener("click", docClick); }
  }
  wireScroll(); renderBar();
}
function docClick(e) {   // tombol "Tampilkan" pada tabel sama yang diringkas
  const b = e.target.closest("[data-cmp-open]"); if (!b) return;
  const wrap = b.closest(".cmp-secsame").previousElementSibling; if (wrap) wrap.classList.add("cmp-open");
  b.closest(".cmp-secsame").remove();
}

// ---------- interaksi ----------
function onClick(e) {
  const t = e.target.closest("[data-cmp]");
  if (!t) { if ($("#cmp-pop") && !e.target.closest("#cmp-pop, #cmp-btn")) closePop(); return; }
  const a = t.dataset.cmp;
  if (a === "pop") togglePop();
  else if (a === "popclose") closePop();
  else if (a === "apply") apply();
  else if (a === "off") off();
  else if (a === "next") go(1);
  else if (a === "prev") go(-1);
  else if (a === "tab") switchTab(t.dataset.side);
  else if (a === "retry") { S.ready = { s: false, t: false }; S.err = { s: null, t: null }; S.tot = null; renderBar(); for (const k of ["s", "t"]) $(`#cmp-f-${k}`)?.contentWindow.location.reload(); }
}
function onChange(e) {
  if (e.target.id === "cmp-filter") {
    S.filter = e.target.checked;
    for (const k of ["s", "t"]) $(`#cmp-f-${k}`)?.contentDocument?.body.classList.toggle("cmp-filter", S.filter);
  } else if (e.target.id === "cmp-sync") S.sync = e.target.checked;
}
function go(dir) {
  if (!S.total) return;
  S.cur = dir > 0 ? (S.cur >= S.total ? 1 : S.cur + 1) : (S.cur <= 1 ? S.total : S.cur - 1);
  const c = $("#cmp-cnt"); if (c) c.textContent = cntText();
  for (const k of ["s", "t"]) {
    const f = $(`#cmp-f-${k}`), d = f?.contentDocument; if (!d) continue;
    $$(".cmp-cur", d).forEach(x => x.classList.remove("cmp-cur"));
    const el = d.querySelector(`[data-cmpd="${S.cur}"]`); if (!el) continue;
    el.classList.add("cmp-cur");
    if (f.offsetParent !== null) {
      lock = true; const w = f.contentWindow;
      w.scrollTo({ top: el.getBoundingClientRect().top + w.scrollY - 150 });
      setTimeout(() => { lock = false; }, 150);
    }
  }
}
function switchTab(side) {
  const old = $(`#cmp-f-${S.tab}`)?.contentWindow?.scrollY || 0;   // posisi scroll dibawa ke tab yang baru
  S.tab = side; $("#cmp-wrap")?.setAttribute("data-tab", side);
  $$(".cmp-tabs [role=tab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.side === side)));
  $(`#cmp-f-${side}`)?.contentWindow?.scrollTo(0, old);
}
function wireScroll() {
  for (const k of ["s", "t"]) {
    const w = $(`#cmp-f-${k}`)?.contentWindow; if (!w || w._cmpScroll) continue;
    w._cmpScroll = true;
    w.addEventListener("scroll", () => {
      if (!S.sync || lock || mq.matches) return;
      const o = $(`#cmp-f-${k === "s" ? "t" : "s"}`)?.contentWindow; if (!o) return;
      lock = true; o.scrollTo(0, w.scrollY); requestAnimationFrame(() => { lock = false; });
    }, { passive: true });
  }
}

// ---------- mesin perbandingan ----------
const cellTxt = td => norm(td.textContent);
const endOf = tr => tr.nextElementSibling?.classList.contains("exp-row") ? tr.nextElementSibling : tr;

function tablesOf(doc) {
  const out = [], seen = {};
  let head = "", hEl = null;
  for (const el of $$("#article h1, #article h2, #article h3, #article h4, #article table", doc)) {
    if (/^H\d$/.test(el.tagName)) { head = norm(el.textContent); hEl = el; continue; }
    if (el.closest(".exp-row")) continue;                       // tabel di dalam detail baris
    const n = seen[head] = (seen[head] || 0) + 1;
    out.push({ el, hEl, id: `${head}#${n}` });
  }
  return out;
}
function rowsOf(t) {
  const body = t?.el.tBodies[0], rows = [];
  if (!body) return rows;
  for (const tr of body.rows) {
    if (tr.classList.contains("exp-row")) continue;
    if (tr.classList.contains("grp")) { rows.push({ tr, grp: norm(tr.textContent) }); continue; }
    const cells = [...tr.cells];
    if (cells.length === 1 && cells[0].colSpan > 1) continue;    // "Tidak ada data" / baris keterangan
    const data = cells.filter(c => !c.classList.contains("n") && !c.classList.contains("exp-tg"));
    rows.push({ tr, data, tx: data.map(cellTxt) });
  }
  return rows;
}
// kolom kunci baris: kandidat = satu kolom (8 pertama) atau 2-3 kolom pertama; dipilih yang unik di kedua sisi dan paling banyak
// cocok antar sisi. Jadi ID urut/otomatis yang beda antar DB (mis. kode Item Group) tidak dipakai kalau nama cocok lebih banyak.
function pickKey(RA, RB) {
  const ra = RA.filter(r => r.tx), rb = RB.filter(r => r.tx);
  let nc = 0; for (const r of [...ra, ...rb]) nc = Math.max(nc, r.tx.length);
  const cands = [];
  for (let i = 0; i < Math.min(nc, 8); i++) cands.push([i]);
  for (let k = 2; k <= Math.min(3, nc); k++) cands.push([...Array(k).keys()]);
  let best = null;
  for (const cols of cands) {
    const ka = ra.map(r => cols.map(i => r.tx[i] ?? "").join("")), kb = rb.map(r => cols.map(i => r.tx[i] ?? "").join(""));
    const sa = new Set(ka), sb = new Set(kb);
    if (sa.size !== ka.length || sb.size !== kb.length) continue;       // kunci harus unik di kedua sisi
    let ov = 0; for (const k of sa) if (sb.has(k)) ov++;
    if (!best || ov > best.ov) best = { cols, ov };
  }
  return best ? best.cols : [0];
}
function keyed(rows, cols) {
  const occ = new Map();
  return rows.map(r => {
    const base = r.grp !== undefined ? "G:" + r.grp : "R:" + cols.map(i => r.tx[i] ?? "").join("");
    const n = (occ.get(base) || 0) + 1; occ.set(base, n);
    return { ...r, k: base + "#" + n };
  });
}
// sejajarkan: urutan sumber dipertahankan, baris yang hanya ada di tujuan disisipkan di tempatnya
function align(A, B) {
  const aKeys = new Set(A.map(x => x.k)), bIdx = new Map(B.map((x, i) => [x.k, i])), seq = [];
  let bp = 0;
  const flushB = upto => { for (; bp < upto; bp++) if (!aKeys.has(B[bp].k)) seq.push({ t: "t", b: B[bp] }); };
  for (const a of A) {
    const i = bIdx.get(a.k);
    if (i === undefined) { seq.push({ t: "s", a }); continue; }
    flushB(i);
    seq.push({ t: a.grp !== undefined ? "g" : "b", a, b: B[i] });
    bp = Math.max(bp, i + 1);
  }
  flushB(B.length);
  return seq;
}
function mkPh(doc, nc, text, d) {
  const tr = doc.createElement("tr"); tr.className = "cmp-ph"; if (d) tr.dataset.cmpd = d;
  const td = doc.createElement("td"); td.colSpan = nc; td.textContent = "— " + text; tr.append(td);
  return tr;
}
function mkGap(doc, nc, n) {
  const tr = doc.createElement("tr"); tr.className = "cmp-gap";
  const td = doc.createElement("td"); td.colSpan = nc; td.innerHTML = `&hellip; ${n} baris sama disembunyikan`; tr.append(td);
  return tr;
}
const colsOf = t => t?.el.tHead?.rows[0]?.cells.length || 1;
function tag(tr, cls, text, d) {
  tr.classList.add(cls); tr.dataset.cmpd = d;
  const td = [...tr.cells].find(c => !c.classList.contains("n") && !c.classList.contains("exp-tg")) || tr.cells[0];
  const s = tr.ownerDocument.createElement("span"); s.className = "cmp-otag"; s.textContent = text; td?.append(s);
}

// hapus tanda hasil perbandingan sebelumnya (perbandingan bisa dihitung ulang kalau salah satu panel render ulang)
function clear(doc) {
  $$(".cmp-ph, .cmp-gap, .cmp-secsame, .cmp-badge, .cmp-badge-row, .cmp-otag", doc).forEach(e => e.remove());
  for (const c of ["cmp-os", "cmp-ot", "cmp-dc", "cmp-same", "cmp-grp-same", "cmp-allsame", "cmp-open", "cmp-cur"])
    $$("." + c, doc).forEach(e => e.classList.remove(c));
  $$("[data-cmpd]", doc).forEach(e => e.removeAttribute("data-cmpd"));
}

function diff(ds, dt) {
  clear(ds); clear(dt);
  const TA = tablesOf(ds), TB = tablesOf(dt), tot = { cells: 0, os: 0, ot: 0, same: 0 };
  let idx = 0;
  const byId = new Map(TB.map(t => [t.id, t])), pairs = [], used = new Set();
  for (const a of TA) { const b = byId.get(a.id); if (b) used.add(b.id); pairs.push([a, b || null]); }
  for (const b of TB) if (!used.has(b.id)) pairs.push([null, b]);

  for (const [ta, tb] of pairs) {
    const RA = rowsOf(ta), RB = rowsOf(tb), K = pickKey(RA, RB);
    const seq = align(keyed(RA, K), keyed(RB, K));
    const bodyA = ta?.el.tBodies[0], bodyB = tb?.el.tBodies[0], ncA = colsOf(ta), ncB = colsOf(tb);
    let lastA = null, lastB = null, n = 0;
    const put = (body, ref, node) => { if (!body) return; ref ? ref.after(node) : body.prepend(node); };
    for (const x of seq) {
      if (x.t === "g") { lastA = x.a.tr; lastB = x.b.tr; continue; }
      if (x.t === "s") {
        const d = ++idx; tag(x.a.tr, "cmp-os", "− hanya di sumber", d); tot.os++; n++;
        const p = mkPh(dt, ncB, `tidak ada di ${tgtLabel()}`, d); if (bodyB) { put(bodyB, lastB, p); lastB = p; }
        lastA = endOf(x.a.tr); continue;
      }
      if (x.t === "t") {
        const d = ++idx; tag(x.b.tr, "cmp-ot", "+ hanya di tujuan", d); tot.ot++; n++;
        const p = mkPh(ds, ncA, `tidak ada di ${srcLabel()}`, d); if (bodyA) { put(bodyA, lastA, p); lastA = p; }
        lastB = endOf(x.b.tr); continue;
      }
      let changed = false;
      const m = Math.min(x.a.data.length, x.b.data.length);
      for (let i = 0; i < m; i++) {
        if (x.a.tx[i] === x.b.tx[i]) continue;
        const d = ++idx; tot.cells++; n++; changed = true;
        for (const c of [x.a.data[i], x.b.data[i]]) { c.classList.add("cmp-dc"); c.dataset.cmpd = d; }
      }
      x.same = !changed;
      lastA = endOf(x.a.tr); lastB = endOf(x.b.tr);
    }
    // tooltip isi sel (sel dipotong satu baris supaya baris kiri dan kanan tetap sejajar)
    for (const r of [...RA, ...RB]) if (r.data) r.data.forEach((c, i) => { if (r.tx[i].length > 24) c.title = r.tx[i]; });
    // baris sama: ditandai (untuk filter "Hanya yang beda") + baris ringkasan "N baris sama disembunyikan"
    let run = [];
    const endRun = () => {
      if (!run.length) return;
      for (const [d, body, nc, side] of [[ds, bodyA, ncA, "a"], [dt, bodyB, ncB, "b"]]) { if (body) run[0][side].tr.before(mkGap(d, nc, run.length)); }
      run = [];
    };
    const grpSame = new Map();
    let curG = null;
    for (const x of seq) {
      if (x.t === "g") { curG = { x, all: true }; grpSame.set(x, curG); continue; }
      if (x.t === "b" && x.same) { x.a.tr.classList.add("cmp-same"); x.b.tr.classList.add("cmp-same"); run.push(x); }
      else { endRun(); if (curG) curG.all = false; }
    }
    endRun();
    for (const [x, g] of grpSame) if (g.all) { x.a.tr.classList.add("cmp-grp-same"); x.b.tr.classList.add("cmp-grp-same"); }
    // badge per tabel + ringkasan tabel yang sama
    const rowsN = seq.filter(x => x.t !== "g").length;
    for (const [t, doc] of [[ta, ds], [tb, dt]]) {
      if (!t) continue;
      const badge = doc.createElement("span");
      badge.className = "badge cmp-badge " + (n ? "warn" : "yes");
      badge.textContent = n ? `≠ ${n} beda` : "✓ Sama";
      const wrap = t.el.closest(".table-wrap") || t.el;
      if (t.hEl) t.hEl.append(badge); else { const row = doc.createElement("div"); row.className = "cmp-badge-row"; row.append(badge); wrap.before(row); }
      if (!n && rowsN) {
        wrap.classList.add("cmp-allsame");
        const s = doc.createElement("div"); s.className = "cmp-secsame";
        s.innerHTML = `<b>&check; Tabel sama</b>, ${rowsN} baris. <button type="button" class="link" data-cmp-open>Tampilkan</button>`;
        wrap.after(s);
      }
    }
    if (!n) tot.same++;
  }
  return { tot, N: idx };
}
