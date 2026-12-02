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

/* ---------- subject / mailto ---------- */
const today = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
const safeLabel = () => (A.cur.label || "case").replace(/[^\w-]/g, "") || "case";
function subject() { const tag = load().tag.trim(); return `${tag ? tag + " " : ""}Risk assessment - ${A.cur.label || "case"} - ${today()}`; }
function mailtoURL(to, subj) {
  return `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, "@")}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(BODY)}`;
}

/* ---------- password strength ---------- */
function strength(pw) {
  if (!pw) return { ok: false, label: "Enter a password (min 10 characters)", cls: "" };
  if (pw.length < 10) return { ok: false, label: `Too short — ${pw.length}/10 characters`, cls: "weak" };
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(r => r.test(pw)).length;
  let score = classes + (pw.length >= 14 ? 1 : 0) + (pw.length >= 18 ? 1 : 0);
  if (/^(.)\1+$/.test(pw) || /^(password|123456|qwerty)/i.test(pw)) score = 0;
  if (score <= 2) return { ok: true, label: "Weak — add length or mix letters, numbers, symbols", cls: "weak" };
  if (score <= 3) return { ok: true, label: "Fair", cls: "fair" };
  return { ok: true, label: "Strong", cls: "strong" };
}

/* ---------- libraries (bundled locally, loaded on demand; no CDN) ---------- */
let libsP = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("load " + src)); document.head.append(s); }); }
function loadLibs() {
  libsP ||= loadScript("vendor/jspdf.umd.min.js?v=1").then(() => loadScript("vendor/jspdf.plugin.autotable.min.js?v=1")).then(() => loadScript("vendor/zip-native.min.js?v=1"))
    .then(() => { window.zip.configure({ useWebWorkers: false }); });
  return libsP;
}

/* ---------- PDF (text report, same content as the on-screen report) ---------- */
const ASCII = { "→": "->", "–": "-", "—": "-", "·": "|", "’": "'", "‘": "'", "“": '"', "”": '"', "≥": ">=", "≤": "<=", "✓": "", "…": "..." };
const T = s => String(s ?? "").replace(/[→–—·’‘“”≥≤✓…]/g, c => ASCII[c]).replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?");
function buildPDF() {
  const c = A.cur, vt = A.vriskTotal(), hc = A.hcrCounts(), f = c.final;
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  doc.setProperties({ title: "Violence risk assessment summary", subject: "V-RISK-10 / HCR-20 V3", creator: "V-RISK-10 -> HCR-20 V3 interview (on-device)" });
  const at = (opts) => window.autoTable(doc, Object.assign({ margin: { left: 40, right: 40 }, styles: { font: "helvetica", fontSize: 8.5, cellPadding: 3, textColor: [31, 42, 55], lineColor: [227, 231, 236], lineWidth: 0.5 },
    headStyles: { fillColor: [238, 241, 244], textColor: [85, 96, 112], fontStyle: "bold" }, theme: "grid" }, opts));
  let y = 48;
  const W = doc.internal.pageSize.getWidth();
  const ensure = (h) => { if (y + h > doc.internal.pageSize.getHeight() - 50) { doc.addPage(); y = 48; } };
  const text = (s, size = 9.5, style = "normal", color = [31, 42, 55]) => { doc.setFont("helvetica", style); doc.setFontSize(size); doc.setTextColor(...color);
    const lines = doc.splitTextToSize(T(s), W - 80); ensure(lines.length * size * 1.25); doc.text(lines, 40, y); y += lines.length * size * 1.25 + 2; };
  const band = (s, fill, ink) => { y += 12; ensure(30); doc.setFillColor(...fill); doc.roundedRect(40, y - 12, W - 80, 20, 4, 4, "F"); text(s, 11.5, "bold", ink); y += 4; };
  const kv = (rows) => { at({ startY: y, theme: "plain", body: rows.map(([k, v]) => [T(k), T(v || "-")]), columnStyles: { 0: { fontStyle: "bold", cellWidth: 130 } }, styles: { fontSize: 9, cellPadding: 2 } }); y = doc.lastAutoTable.finalY + 8; };
  text("Violence risk assessment summary", 16, "bold"); y += 2;
  kv([["Case", c.label || "(unlabelled)"], ["Setting", A.SET_TXT[c.setting] || "-"], ["Instruments", "V-RISK-10 (screen); HCR-20 V3 (structured professional judgment)"],
    ["Status", `V-RISK-10 ${vt.scored + vt.dk}/10 answered; HCR-20 V3 ${hc.rated}/20 rated` + (hc.later + hc.pending ? ` - incomplete (${hc.later} deferred, ${hc.pending} pending)` : " - complete")],
    ["Generated", today() + " (on-device)"]]);
  band("Section 1 - V-RISK-10", [246, 227, 232], [138, 46, 74]);
  at({ startY: y, head: [["#", "Item", "Rating"]], body: VRISK.map(v => { const s = c.v[v.id] || {}; return [v.n, T(v.name + (s.note ? "\nNote: " + s.note : "")), T(A.VR_TXT(s.score))]; }),
    columnStyles: { 0: { cellWidth: 22, halign: "center" }, 2: { cellWidth: 110 } } });
  y = doc.lastAutoTable.finalY + 10;
  kv([["Total score", `${vt.total} / 20` + (vt.dk || vt.unrated ? ` (${vt.scored} items scored; ${vt.dk} don't know; ${vt.unrated} not scored)` : "")],
    ["Clinical evaluation", c.vjudge.risk ? A.LMH_TXT[c.vjudge.risk] + " risk" : "Not recorded"],
    ["Suggested next step", (VR_REC.find(o => o.v === c.vjudge.rec) || {}).label || "Not recorded"], ["Justification", c.vjudge.note]]);
  doc.addPage(); y = 48;
  band("Section 2 - HCR-20 V3", [227, 240, 232], [43, 102, 70]);
  text(`Presence: N = not present, P = possibly/partially present, Y = present. Relevance: Low/Moderate/High. R items rated for ${c.rContext === "in" ? "institutional (In)" : "community (Out)"} context.`, 8.5, "normal", [85, 96, 112]);
  ["H", "C", "R"].forEach(sc => {
    text(`${A.SCALE_NAME[sc]} scale`, 11, "bold"); y -= 4;
    at({ startY: y, head: [["Item", "Presence", "Sub-items", "Relevance"]],
      body: HCR.filter(h => h.scale === sc).map(h => { const s = c.h[h.id] || {}; const st = A.hStatus(h.id);
        const pres = st === "done" ? (s.p === "O" ? "Omitted" : s.p) : st === "later" ? "Deferred" : "Pending";
        const subs = h.subs.filter(([k]) => s.subs && s.subs[k]).map(([k]) => `${k}:${s.subs[k] === "O" ? "Omit" : s.subs[k]}`).join(" ");
        return [T(`${h.id} ${h.title}` + (s.note ? "\nNote: " + s.note : "")), pres, subs || "-", s.r ? A.LMH_TXT[s.r] : "-"]; }),
      columnStyles: { 1: { cellWidth: 62, halign: "center" }, 2: { cellWidth: 70, halign: "center" }, 3: { cellWidth: 62, halign: "center" } } });
    y = doc.lastAutoTable.finalY + 10;
    if (c.oc[sc]) text(`Other considerations (${sc}): ${c.oc[sc]}`, 9);
  });
  text("Formulation, scenarios and management", 11, "bold"); y -= 4;
  kv([["Formulation", f.formulation], ["Scenarios", f.scenarios], ["Management", f.management]]);
  text("Summary risk ratings", 11, "bold"); y -= 4;
  kv([["Case prioritization", A.LMH_TXT[f.cp] || "Not recorded"], ["Serious physical harm", A.LMH_TXT[f.sph] || "Not recorded"], ["Imminent violence", A.LMH_TXT[f.iv] || "Not recorded"],
    ["Other risks", f.otherRisks], ["Review", f.review]]);
  text(`Descriptive item count (not interpretive): N=0, P=1, Y=2 summed over ${hc.rated - hc.omit} rated, non-omitted items = ${hc.sum} (H ${hc.scale.H}, C ${hc.scale.C}, R ${hc.scale.R}). HCR-20 V3 is structured professional judgment; this count has no cut-off and does not determine the summary risk ratings.`, 8.5);
  y += 6;
  text("HCR-20 V3 (c) Douglas, Hart, Webster & Belfrage (2013); ratings follow the evaluator's licensed manual. V-RISK-10 (c) SIFER, Oslo University Hospital. Item pairings and prompts are an interview aid created for this app. Generated on-device.", 7.5, "normal", [85, 96, 112]);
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
  A.openSheet("Email report (encrypted)", body());
}
function rerender() {
  const b = document.getElementById("sheet-body"); const st = b.scrollTop;
  const keep = ["em-to", "em-pw", "em-pw2"].map(id => [id, (document.getElementById(id) || {}).value]);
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

  // password
  const pw = el("input", { type: "password", id: "em-pw", autocomplete: "off", placeholder: "Password (min 10 characters)" });
  const pw2 = el("input", { type: "password", id: "em-pw2", autocomplete: "off", placeholder: "Confirm password" });
  const meter = el("div", { class: "meter", id: "em-meter" });
  const show = el("label", { class: "showpw" }, el("input", { type: "checkbox", onchange: e => { pw.type = pw2.type = e.target.checked ? "text" : "password"; } }), " Show");

  const status = el("div", { class: "fieldmsg", id: "em-status" });
  const prepBtn = el("button", { type: "button", class: "btn primary block", id: "em-prepare" }, "1 · Encrypt report (AES-256)");
  const shareBtn = el("button", { type: "button", class: "btn primary block", id: "em-share", hidden: true }, "2 · Share encrypted file to Mail…");
  const mailBtn = el("button", { type: "button", class: "btn block", id: "em-mailto", hidden: true }, "2 · Save encrypted file & open Mail");

  function check() {
    const e = to.value.trim(); const s = strength(pw.value);
    toMsg.textContent = e && !valid(e) ? "That doesn't look like a valid email address." : "";
    meter.textContent = s.label; meter.className = "meter " + s.cls;
    const match = pw.value && pw.value === pw2.value;
    const ok = valid(e) && s.ok && match;
    prepBtn.disabled = !ok && !prepared;
    if (pw2.value && !match) meter.textContent += " · passwords don't match";
    return ok;
  }
  restoreReady = () => { const share = canShareFile(prepared.file); shareBtn.hidden = !share; mailBtn.hidden = false; mailBtn.className = "btn block" + (share ? "" : " primary");
    status.replaceChildren(el("b", null, "Encrypted file ready: "), `${prepared.file.name} (AES-256 ZIP).`); prepBtn.disabled = false; };
  function invalidate() { if (prepared) { prepared = null; shareBtn.hidden = mailBtn.hidden = true; status.textContent = "Recipient or case changed — encrypt again."; } }
  [to, pw, pw2].forEach(i => i.addEventListener("input", () => { if (i === to) { invalidate(); paintChips(); } check(); }));

  prepBtn.addEventListener("click", async () => {
    if (!check()) { status.textContent = "Enter a valid recipient and matching passwords (min 10 characters)."; return; }
    prepBtn.disabled = true; status.textContent = "Encrypting on this device…";
    try {
      await loadLibs();
      const base = `Risk-summary_${safeLabel()}_${today()}`;
      const pdf = buildPDF();
      const zipBlob = await encryptZip(pdf, base + ".pdf", pw.value);
      const file = new File([zipBlob], base + ".zip", { type: "application/zip" });
      prepared = { file, to: to.value.trim(), subject: subject() };
      pw.value = pw2.value = ""; // never kept
      status.replaceChildren(el("b", null, "Encrypted file ready: "), `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB, AES-256 ZIP). Password cleared from the form.`);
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
    el("label", { class: "field" }, el("span", null, "To"), to), toMsg, chips, el("div", { class: "card-tools" }, saveFav),
    el("div", { class: "field" }, el("span", { class: "flabel" }, "Subject"), el("div", { class: "subjprev", id: "em-subject" }, subject())),
    el("label", { class: "field" }, el("span", null, "Attachment password"), pw), pw2, el("div", { class: "row" }, meter, show),
    el("div", { class: "reminder" }, "🔑 Share the password separately (call/text), never in the same email."),
    prepBtn, status, shareBtn, mailBtn,
    el("p", { class: "small muted" }, "The report is always sent as an AES-256 encrypted ZIP containing the PDF. Recipients open it with 7-Zip, WinZip, Keka (Mac), or a similar tool. The email body contains no report content."),
    settings(d));
  paintChips(); check();
  return wrap;
}

function settings(d) {
  const det = el("details", { class: "panel", id: "em-settings" }, el("summary", null, el("b", null, "Email settings & saved addresses")));
  const tag = el("input", { type: "text", id: "em-tag", maxlength: 40, placeholder: "e.g. [secure] or #encrypt", autocapitalize: "off" });
  tag.value = d.tag;
  tag.addEventListener("input", () => { const x = load(); x.tag = tag.value; save(x); const s = document.getElementById("em-subject"); if (s) s.textContent = subject(); });
  det.append(el("label", { class: "field" }, el("span", null, "Secure-email subject tag (added to every subject)"), tag));
  det.append(el("h3", null, "Saved addresses"));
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
  det.append(el("h3", null, "Recent"));
  if (!d.recents.length) det.append(el("p", { class: "empty" }, "None yet."));
  d.recents.forEach(r => det.append(el("div", { class: "addr", "data-recent": r.email },
    el("div", { class: "addr-main" }, r.email, el("div", { class: "small muted" }, `used ${d.counts[r.email] || 1}×`)),
    el("button", { type: "button", class: "tool danger", "aria-label": "Remove " + r.email, onclick: () => { const x = load(); x.recents = x.recents.filter(z => z.email !== r.email); delete x.counts[r.email]; save(x); rerender(); } }, "Remove"))));
  det.append(el("button", { type: "button", class: "btn block danger", id: "em-clear", onclick: () => clearAddresses(rerender) }, "Clear all saved addresses"));
  return det;
}

const VREmail = window.VREmail = { open, clearAddresses, _nav: url => { window.location.href = url; }, _strength: strength, _mailtoURL: mailtoURL, _load: load };
})();
