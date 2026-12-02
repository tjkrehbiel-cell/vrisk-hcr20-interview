/* Encrypted email hand-off. The app itself never sends anything:
 * it builds the report PDF on-device, encrypts it into an AES-256 ZIP on-device,
 * and hands the file to the phone's share sheet / mail app. Unencrypted email is not offered.
 * Address book + subject tag live only in this device's localStorage. Passwords are never stored. */
(() => {
"use strict";
const A = window.__app;
const { el, toast } = A;
const KEY = "vrhcr.v1.email";
const BODY = "Encrypted report attached separately; password provided by phone/text.";
const SHARE_TEXT = "Encrypted report attached; password provided separately by phone/text.";
const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;
const MAX_RECENTS = 5;

/* ---------- address book ---------- */
function load() {
  let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { d = null; }
  d = d || {}; d.favs ||= []; d.recents ||= []; d.counts ||= {}; d.tag ??= ""; d.def ??= null; d.phiSeen ??= false;
  return d;
}
function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
const norm = e => (e || "").trim().toLowerCase();
const valid = e => EMAIL_RE.test((e || "").trim()) && e.trim().length <= 254;
function recordUse(email) {
  const d = load(); const e = norm(email);
  d.counts[e] = (d.counts[e] || 0) + 1;
  d.recents = [{ email: e, last: Date.now() }, ...d.recents.filter(r => r.email !== e)].slice(0, MAX_RECENTS);
  save(d);
}
function ranked() {
  const d = load(); const out = []; const seen = new Set();
  const push = (email, label, kind) => { if (!seen.has(email)) { seen.add(email); out.push({ email, label, kind }); } };
  const favLabel = e => (d.favs.find(f => f.email === e) || {}).label;
  if (d.def) push(d.def, favLabel(d.def), "default");
  // Most-used first (favorites and recents together); ties: favorites, then most recent.
  const last = e => (d.recents.find(r => r.email === e) || {}).last || 0;
  const pool = [...d.favs.map(f => ({ email: f.email, label: f.label, kind: "fav" })),
    ...d.recents.filter(r => !d.favs.some(f => f.email === r.email)).map(r => ({ email: r.email, label: undefined, kind: "recent" }))];
  pool.sort((a, b) => (d.counts[b.email] || 0) - (d.counts[a.email] || 0) || (a.kind === "fav" ? -1 : 0) - (b.kind === "fav" ? -1 : 0) || last(b.email) - last(a.email))
    .forEach(x => push(x.email, x.label, x.kind));
  return out;
}
function clearAddresses(after) {
  const d = load();
  if (!d.favs.length && !d.recents.length && !d.def) { toast("No saved addresses"); return; }
  if (!confirm("Clear all saved and recent email addresses on this device?")) return;
  d.favs = []; d.recents = []; d.counts = {}; d.def = null; save(d); toast("Saved addresses cleared"); after && after();
}

/* ---------- subject / file name ---------- */
function baseName() { return `Risk assessment - ${A.SETTING_TXT[A.S.setting] || "Exam"} - ${A.examStamp()}`; }
function subject() { const tag = load().tag.trim(); return `${tag ? tag + " " : ""}${baseName()}`; }
function mailtoURL(to, subj) {
  return `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, "@")}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(BODY)}`;
}

/* ---------- libraries (bundled locally, loaded on demand; no CDN) ---------- */
let libsP = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("load " + src)); document.head.append(s); }); }
function loadLibs() {
  libsP ||= loadScript("vendor/jspdf.umd.min.js?v=1").then(() => loadScript("vendor/jspdf.plugin.autotable.min.js?v=1")).then(() => loadScript("vendor/zip-native.min.js?v=1"))
    .then(() => { window.zip.configure({ useWebWorkers: false }); });
  return libsP;
}

/* ---------- PDF (compact) ---------- */
const ASCII = { "→": "->", "–": "-", "—": "-", "·": "|", "’": "'", "‘": "'", "“": '"', "”": '"', "≥": ">=", "≤": "<=", "✓": "", "…": "..." };
const T = s => String(s ?? "").replace(/[→–—·’‘“”≥≤✓…]/g, c => ASCII[c]).replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?");
function buildPDF() {
  const r = A.reportModel();
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  doc.setProperties({ title: T(baseName()), creator: "V-RISK-10 -> HCR-20 V3 exam tool (on-device)" });
  const base = { margin: { left: 36, right: 36 }, theme: "grid", styles: { font: "helvetica", fontSize: 8, cellPadding: 2.2, textColor: [31, 42, 55], lineColor: [222, 226, 231], lineWidth: 0.4 } };
  const at = o => window.autoTable(doc, Object.assign({}, base, o));
  doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text(T(`Violence risk assessment - ${r.setting}`), 36, 40);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(85, 96, 112);
  doc.text(T(`Inpatient | Exam ${r.exam} | Duration ${r.duration} | V-RISK-10 ${r.vt.total}/20 | HCR-20 V3 ${r.hc.rated}/20 rated`), 36, 54);
  at({ startY: 64, head: [[{ content: T(`V-RISK-10   Total ${r.vt.total}/20 (${r.vt.scored} scored, ${r.vt.dk} don't know, ${r.vt.unrated} open)   Risk: ${r.judg.risk}   Next: ${r.judg.rec}`), colSpan: 3 }], ["#", "Item", "Rating"]],
    headStyles: { fillColor: [246, 227, 232], textColor: [138, 46, 74], fontStyle: "bold" },
    body: r.vrows.map(v => [v.n, T(v.name + (v.note ? "  - " + v.note : "")), T(v.rating)]),
    columnStyles: { 0: { cellWidth: 20, halign: "center" }, 2: { cellWidth: 90 } } });
  const rows = [];
  ["H", "C", "R"].forEach(sc => {
    rows.push([{ content: { H: "Historical", C: "Clinical", R: "Risk management (institutional context)" }[sc], colSpan: 4, styles: { fontStyle: "bold", fillColor: [244, 248, 245] } }]);
    r.hrows.filter(h => h.scale === sc).forEach(h => rows.push([T(`${h.id} ${h.title}` + (h.note ? "  - " + h.note : "")), h.pres, h.subs || "", h.rel || ""]));
  });
  at({ startY: doc.lastAutoTable.finalY + 10, head: [[{ content: T(`HCR-20 V3   ${r.hc.rated}/20 rated (${r.hc.later} skipped, ${r.hc.pending} open)   Case prioritization: ${r.judg.cp}   Serious physical harm: ${r.judg.sph}   Imminent violence: ${r.judg.iv}`), colSpan: 4 }], ["Item", "Presence", "Sub-items", "Relevance"]],
    headStyles: { fillColor: [227, 240, 232], textColor: [43, 102, 70], fontStyle: "bold" }, body: rows,
    columnStyles: { 1: { cellWidth: 52, halign: "center" }, 2: { cellWidth: 70, halign: "center" }, 3: { cellWidth: 56, halign: "center" } } });
  let y = doc.lastAutoTable.finalY + 12;
  doc.setTextColor(31, 42, 55); doc.setFontSize(8.5);
  const para = (txt, size = 8.5, color = [31, 42, 55]) => { doc.setFontSize(size); doc.setTextColor(...color); const ls = doc.splitTextToSize(T(txt), doc.internal.pageSize.getWidth() - 72);
    if (y + ls.length * size * 1.2 > doc.internal.pageSize.getHeight() - 30) { doc.addPage(); y = 40; } doc.text(ls, 36, y); y += ls.length * size * 1.2 + 4; };
  if (r.formulation) para("Formulation: " + r.formulation, 9);
  para(`Descriptive HCR count (not interpretive; N=0 P=1 Y=2 over rated non-omitted items): ${r.hc.sum}. HCR-20 V3 is structured professional judgment with no cut-off. Ratings per the examiner's licensed manual / official V-RISK-10 form. HCR-20 V3 (c) Douglas, Hart, Webster & Belfrage 2013; V-RISK-10 (c) SIFER. Generated on-device.`, 7, [85, 96, 112]);
  return doc.output("blob");
}
async function encryptZip(pdfBlob, pdfName, password) {
  const zw = new window.zip.ZipWriter(new window.zip.BlobWriter("application/zip"), { password, encryptionStrength: 3, zipCrypto: false });
  await zw.add(pdfName, new window.zip.BlobReader(pdfBlob));
  return zw.close();
}

/* ---------- sheet ---------- */
let prepared = null; // { file, to, subject }
function canShareFile(file) { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] })); } catch { return false; } }

function open() {
  A.flush(); prepared = null; loadLibs().catch(() => {});
  A.openSheet("Email report · encrypted", body());
}
function rerender() {
  const b = document.getElementById("sheet-body"); const st = b.scrollTop;
  const keep = ["em-to", "em-pw"].map(id => [id, (document.getElementById(id) || {}).value]);
  const wasOpen = (document.getElementById("em-settings") || {}).open; const kept = prepared;
  b.replaceChildren(body());
  keep.forEach(([id, v]) => { const i = document.getElementById(id); if (i && v !== undefined) { i.value = v; } });
  if (wasOpen) document.getElementById("em-settings").open = true;
  document.getElementById("em-to").dispatchEvent(new Event("input"));
  if (kept && norm(kept.to) === norm(document.getElementById("em-to").value)) { prepared = kept; restoreReady(); }
  b.scrollTop = st;
}
let restoreReady = () => {};

function body() {
  const d = load(); const wrap = el("div", { class: "email" });
  if (!d.phiSeen) wrap.append(el("div", { class: "phi", id: "phi-notice" },
    el("span", null, "Emailed reports contain PHI; send only via your organization-approved secure email."),
    el("button", { type: "button", class: "phi-x", "aria-label": "Dismiss notice", onclick: () => { const x = load(); x.phiSeen = true; save(x); document.getElementById("phi-notice").remove(); } }, "✕")));

  // recipient
  const to = el("input", { type: "email", id: "em-to", inputmode: "email", autocomplete: "email", autocapitalize: "off", spellcheck: "false", placeholder: "name@organization.org" });
  to.value = (wrap._to = d.def || "");
  const toMsg = el("div", { class: "fieldmsg", id: "em-to-msg" });
  const chips = el("div", { class: "qchips", id: "em-chips" });
  const paintChips = () => {
    chips.replaceChildren(...ranked().map(r => el("button", { type: "button", class: "qchip" + (norm(to.value) === r.email ? " on" : ""), "data-email": r.email, "aria-pressed": norm(to.value) === r.email ? "true" : "false",
      onclick: () => { to.value = r.email; invalidate(); paintChips(); check(); } },
      r.kind === "default" ? "★ " : r.kind === "recent" ? "↺ " : "☆ ", r.label ? `${r.label} · ${r.email}` : r.email)));
    if (!chips.children.length) chips.append(el("span", { class: "muted small" }, "Saved and recent addresses appear here."));
  };
  const saveFav = el("button", { type: "button", class: "tool", id: "em-savefav", onclick: () => {
    const e = norm(to.value); if (!valid(e)) { toMsg.textContent = "Enter a valid email address first."; return; }
    const label = prompt("Label for this address (e.g. Forensic review team):", "") ?? null; if (label === null) return;
    const x = load(); const ex = x.favs.find(f => f.email === e);
    if (ex) ex.label = label.trim() || ex.label; else x.favs.push({ id: "f" + Date.now().toString(36), label: label.trim() || e.split("@")[0], email: e });
    save(x); toast("Saved to quick addresses"); rerender(); } }, "☆ Save address");

  // password (any length >= 1; never stored)
  const pw = el("input", { type: "password", id: "em-pw", autocomplete: "off", placeholder: "Password", "aria-label": "Attachment password" });
  const show = el("label", { class: "showpw" }, el("input", { type: "checkbox", id: "em-show", onchange: e => { pw.type = e.target.checked ? "text" : "password"; } }), "Show");
  const status = el("div", { class: "fieldmsg", id: "em-status" });
  const prepBtn = el("button", { type: "button", class: "btn primary block", id: "em-prepare" }, "1 · Encrypt (AES-256 ZIP)");
  const shareBtn = el("button", { type: "button", class: "btn primary block", id: "em-share", hidden: true }, "2 · Share to Mail…");
  const mailBtn = el("button", { type: "button", class: "btn block", id: "em-mailto", hidden: true }, "2 · Save file & open Mail");

  function check() {
    const e = to.value.trim();
    toMsg.textContent = e && !valid(e) ? "Invalid email address." : "";
    const ok = valid(e) && pw.value.length >= 1;
    prepBtn.disabled = !ok;
    return ok;
  }
  restoreReady = () => { const share = canShareFile(prepared.file); shareBtn.hidden = !share; mailBtn.hidden = false; mailBtn.className = "btn block" + (share ? "" : " primary");
    status.replaceChildren(el("b", null, "Encrypted file ready: "), `${prepared.file.name} (AES-256 ZIP).`); prepBtn.disabled = false; };
  function invalidate() { if (prepared) { prepared = null; shareBtn.hidden = mailBtn.hidden = true; status.textContent = "Recipient or case changed — encrypt again."; } }
  [to, pw].forEach(i => i.addEventListener("input", () => { if (i === to) { invalidate(); paintChips(); } check(); }));

  prepBtn.addEventListener("click", async () => {
    if (!check()) { status.textContent = "Enter a valid recipient and a password."; return; }
    prepBtn.disabled = true; status.textContent = "Encrypting on this device…";
    try {
      await loadLibs();
      const base = baseName();
      const pdf = buildPDF();
      const zipBlob = await encryptZip(pdf, base + ".pdf", pw.value);
      const file = new File([zipBlob], base + ".zip", { type: "application/zip" });
      prepared = { file, to: to.value.trim(), subject: subject() };
      pw.value = ""; // never kept
      status.replaceChildren(el("b", null, "Encrypted file ready: "), `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB, AES-256). Password cleared.`);
      const share = canShareFile(file);
      shareBtn.hidden = !share; mailBtn.hidden = false;
      mailBtn.className = "btn block" + (share ? "" : " primary");
      window.__emailLast = { name: file.name, size: file.size, share, subject: prepared.subject };
    } catch (err) { status.textContent = "Could not encrypt: " + (err && err.message || err); }
    prepBtn.disabled = false; check();
  });
  shareBtn.addEventListener("click", async () => {
    if (!prepared) return;
    const p = prepared;
    try {
      const pr = navigator.share({ files: [p.file], title: p.subject, text: SHARE_TEXT });
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(p.to).catch(() => {});
      recordUse(p.to); toast("Recipient copied — paste into To if needed");
      await pr; status.textContent = "Handed to the share sheet. Send the password separately by phone or text.";
    } catch (e) { if (e && e.name === "AbortError") status.textContent = "Share cancelled."; else status.textContent = "Share failed — use “Save encrypted file & open Mail”."; }
    paintChips();
  });
  mailBtn.addEventListener("click", () => {
    if (!prepared) return;
    const p = prepared; const url = URL.createObjectURL(p.file);
    const a = el("a", { href: url, download: p.file.name }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    recordUse(p.to);
    const mt = mailtoURL(p.to, p.subject); window.__lastMailto = mt;
    setTimeout(() => VREmail._nav(mt), 700);
    status.textContent = "Encrypted file saved. Attach it in the email that opens; send the password separately by phone or text.";
    paintChips();
  });

  wrap.append(
    el("label", { class: "f", for: "em-to" }, "To"), to, toMsg, chips, el("div", null, saveFav),
    el("label", { class: "f" }, "Subject"), el("div", { class: "subjprev", id: "em-subject" }, subject()),
    el("label", { class: "f", for: "em-pw" }, "Attachment password"), el("div", { class: "pwrow" }, pw, show),
    el("div", { class: "reminder" }, "🔑 Share the password separately (call/text), never in the same email."),
    prepBtn, status, shareBtn, mailBtn,
    settings(d));
  paintChips(); check();
  return wrap;
}

function settings(d) {
  const det = el("details", { class: "settings", id: "em-settings" }, el("summary", null, "Subject tag & saved addresses"));
  const tag = el("input", { type: "text", id: "em-tag", maxlength: 40, placeholder: "e.g. [secure] or #encrypt", autocapitalize: "off" });
  tag.value = d.tag;
  tag.addEventListener("input", () => { const x = load(); x.tag = tag.value; save(x); const s = document.getElementById("em-subject"); if (s) s.textContent = subject(); });
  det.append(el("label", { class: "f", for: "em-tag" }, "Secure-email subject tag"), tag);
  det.append(el("label", { class: "f" }, "Saved"));
  if (!d.favs.length) det.append(el("p", { class: "empty" }, "None saved."));
  d.favs.forEach(f => det.append(el("div", { class: "addr", "data-fav": f.email },
    el("div", { class: "addr-main" }, el("b", null, (d.def === f.email ? "★ " : "") + f.label), el("div", { class: "small muted" }, f.email)),
    el("button", { type: "button", class: "tool", onclick: () => { const x = load(); x.def = x.def === f.email ? null : f.email; save(x); rerender(); } }, d.def === f.email ? "Unset default" : "Default"),
    el("button", { type: "button", class: "tool", onclick: () => {
      const label = prompt("Label:", f.label); if (label === null) return; const email = prompt("Email:", f.email); if (email === null) return;
      if (!valid(email)) { alert("Not a valid email address."); return; }
      const x = load(); const g = x.favs.find(z => z.id === f.id); const old = g.email; g.label = label.trim() || g.label; g.email = norm(email);
      if (x.def === old) x.def = g.email; save(x); rerender(); } }, "Edit"),
    el("button", { type: "button", class: "tool danger", "aria-label": "Delete " + f.label, onclick: () => { const x = load(); x.favs = x.favs.filter(z => z.id !== f.id); if (x.def === f.email) x.def = null; save(x); rerender(); } }, "Delete"))));
  det.append(el("label", { class: "f" }, "Recent"));
  if (!d.recents.length) det.append(el("p", { class: "empty" }, "None yet."));
  d.recents.forEach(r => det.append(el("div", { class: "addr", "data-recent": r.email },
    el("div", { class: "addr-main" }, r.email, el("div", { class: "small muted" }, `used ${d.counts[r.email] || 1}×`)),
    el("button", { type: "button", class: "tool danger", "aria-label": "Remove " + r.email, onclick: () => { const x = load(); x.recents = x.recents.filter(z => z.email !== r.email); delete x.counts[r.email]; save(x); rerender(); } }, "Remove"))));
  det.append(el("button", { type: "button", class: "btn block danger", id: "em-clear", onclick: () => clearAddresses(rerender) }, "Clear all addresses"));
  return det;
}

const VREmail = window.VREmail = { open, clearAddresses, _nav: url => { window.location.href = url; }, _mailtoURL: mailtoURL, _load: load };
})();
