/* Export: two form-style PDFs (V-RISK-10, HCR-20 V3), built on-device.
 * Default: plain PDFs -> share sheet (Save to Files / Mail / Drive...) or download.
 * Optional: encrypt both into one AES-256 ZIP with a password (any length; never stored).
 * The app itself never sends anything. Address book + subject tag live only in localStorage. */
(() => {
"use strict";
const A = window.__app;
const { el, toast } = A;
const KEY = "vrhcr.v1.email";
const BODY_PLAIN = "V-RISK-10 and HCR-20 V3 forms attached (PDF).";
const BODY_ENC = "Encrypted report attached separately; password provided by phone/text.";
const SHARE_PLAIN = "V-RISK-10 and HCR-20 V3 forms (PDF).";
const SHARE_ENC = "Encrypted report attached; password provided separately by phone/text.";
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
const tail = () => `${A.SETTING_TXT[A.S.setting] || "Exam"} - ${A.examStamp()}`;
function subject() { const tag = load().tag.trim(); return `${tag ? tag + " " : ""}${baseName()}`; }
function mailtoURL(to, subj, body) {
  return `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, "@")}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
}


/* ---------- libraries (bundled locally, loaded on demand; no CDN) ---------- */
let libsP = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => { libsP = null; rej(new Error("load " + src)); }; document.head.append(s); }); }
function loadLibs() {
  libsP ||= loadScript("vendor/jspdf.umd.min.js?v=1").then(() => loadScript("forms.js?v=30")).then(() => loadScript("vendor/zip-native.min.js?v=1"))
    .then(() => { window.zip.configure({ useWebWorkers: false }); });
  return libsP;
}

/* ---------- build ---------- */
function buildFiles() {
  const m = A.formModel(); const t = tail();
  return {
    vr: new File([window.VRForms.vrisk(m)], `V-RISK-10 - ${t}.pdf`, { type: "application/pdf" }),
    hcr: new File([window.VRForms.hcr(m)], `HCR-20 V3 - ${t}.pdf`, { type: "application/pdf" }),
  };
}
async function encryptZip(files, password) {
  const zw = new window.zip.ZipWriter(new window.zip.BlobWriter("application/zip"), { password, encryptionStrength: 3, zipCrypto: false });
  for (const f of files) await zw.add(f.name, new window.zip.BlobReader(f));
  const blob = await zw.close();
  return new File([blob], baseName() + ".zip", { type: "application/zip" });
}

/* ---------- delivery ---------- */
function canShare(files) { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files })); } catch { return false; } }
function download(files) {
  files.forEach((f, i) => setTimeout(() => { const url = URL.createObjectURL(f); const a = el("a", { href: url, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }, i * 600));
}

let ready = null;   // { vr, hcr } plain files for the current exam
let zipped = null;  // encrypted ZIP File
let queue = [];     // remaining files when the device can only share one at a time

function open() {
  A.flush(); ready = null; zipped = null; queue = [];
  A.openSheet("Save / share forms", body());
  loadLibs().then(() => { ready = buildFiles(); window.__exportReady = { names: [ready.vr.name, ready.hcr.name], sizes: [ready.vr.size, ready.hcr.size] }; paintReady(); })
    .catch(e => { setStatus("Could not build PDFs: " + (e && e.message || e)); });
}
let paintReady = () => {}, setStatus = () => {};

function body() {
  const d = load(); const wrap = el("div", { class: "email export" });
  if (!d.phiSeen) wrap.append(el("div", { class: "phi", id: "phi-notice" },
    el("span", null, "Forms carry no patient identifiers, but notes are clinical data — store/send only via approved channels."),
    el("button", { type: "button", class: "phi-x", "aria-label": "Dismiss notice", onclick: () => { const x = load(); x.phiSeen = true; save(x); document.getElementById("phi-notice").remove(); } }, "✕")));

  const files = el("div", { class: "filelist", id: "ex-files" }, el("div", null, "📄 ", el("b", null, "V-RISK-10"), " form · 2 pages"), el("div", null, "📄 ", el("b", null, "HCR-20 V3"), " summary sheet"));
  const status = el("div", { class: "fieldmsg", id: "ex-status" }, "Preparing PDFs on this device…");
  setStatus = t => { status.textContent = t; };

  // encryption toggle
  const enc = el("input", { type: "checkbox", id: "ex-encrypt" });
  const encRow = el("label", { class: "toggle" }, enc, el("span", null, el("b", null, "Encrypt with password"), el("small", null, " — one AES-256 ZIP holding both PDFs")));
  const pw = el("input", { type: "password", id: "em-pw", autocomplete: "off", placeholder: "Password (any length)", "aria-label": "ZIP password" });
  const show = el("label", { class: "showpw" }, el("input", { type: "checkbox", id: "em-show", onchange: e => { pw.type = e.target.checked ? "text" : "password"; } }), "Show");
  const encBox = el("div", { class: "encbox", id: "ex-encbox", hidden: true }, el("div", { class: "pwrow" }, pw, show),
    el("div", { class: "reminder" }, "🔑 Give the password separately (call/text). Opens with 7-Zip, WinZip, macOS Archive Utility or a phone unzip app (iPhone Files can’t open password ZIPs)."));

  // plain buttons
  const bBoth = el("button", { type: "button", class: "btn primary block big", id: "ex-both", disabled: true }, "⇪ Save / share both PDFs");
  const bVr = el("button", { type: "button", class: "btn", id: "ex-vr", disabled: true }, "V-RISK-10 PDF");
  const bHcr = el("button", { type: "button", class: "btn", id: "ex-hcr", disabled: true }, "HCR-20 V3 PDF");
  const plainBox = el("div", { id: "ex-plain" }, bBoth, el("div", { class: "row2" }, bVr, bHcr));
  // encrypted buttons
  const bEnc = el("button", { type: "button", class: "btn primary block", id: "ex-zip", disabled: true }, "1 · Encrypt both (AES-256 ZIP)");
  const bZipShare = el("button", { type: "button", class: "btn primary block", id: "ex-zip-share", hidden: true }, "2 · Save / share encrypted ZIP");
  const zipBox = el("div", { id: "ex-zipbox", hidden: true }, bEnc, bZipShare);
  const bNext = el("button", { type: "button", class: "btn primary block", id: "ex-next", hidden: true }, "Share next");
  const bDl = el("button", { type: "button", class: "tool", id: "ex-download", disabled: true }, "⬇ Download instead");
  const bMail = el("button", { type: "button", class: "tool", id: "em-mailto" }, "✉ Open Mail draft");

  // optional recipient (copied to clipboard on share; used by the Mail draft)
  const to = el("input", { type: "email", id: "em-to", inputmode: "email", autocomplete: "email", autocapitalize: "off", spellcheck: "false", placeholder: "Optional: name@organization.org" });
  to.value = d.def || "";
  const toMsg = el("div", { class: "fieldmsg", id: "em-to-msg" });
  const chips = el("div", { class: "qchips", id: "em-chips" });
  const paintChips = () => {
    chips.replaceChildren(...ranked().map(r => el("button", { type: "button", class: "qchip" + (norm(to.value) === r.email ? " on" : ""), "data-email": r.email, "aria-pressed": norm(to.value) === r.email ? "true" : "false",
      onclick: () => { to.value = norm(to.value) === r.email ? "" : r.email; paintChips(); check(); } },
      r.kind === "default" ? "★ " : r.kind === "recent" ? "↺ " : "☆ ", r.label ? `${r.label} · ${r.email}` : r.email)));
  };
  const saveFav = el("button", { type: "button", class: "tool", id: "em-savefav", onclick: () => {
    const e = norm(to.value); if (!valid(e)) { toMsg.textContent = "Enter a valid email address first."; return; }
    const label = prompt("Label for this address (e.g. Forensic review team):", "") ?? null; if (label === null) return;
    const x = load(); const ex = x.favs.find(f => f.email === e);
    if (ex) ex.label = label.trim() || ex.label; else x.favs.push({ id: "f" + Date.now().toString(36), label: label.trim() || e.split("@")[0], email: e });
    save(x); toast("Saved to quick addresses"); paintChips(); } }, "☆ Save address");
  const mail = el("details", { class: "settings", id: "em-box" }, el("summary", null, "Email to… (optional)"),
    el("label", { class: "f", for: "em-to" }, "To"), to, toMsg, chips, el("div", null, saveFav, bMail),
    el("label", { class: "f" }, "Subject"), el("div", { class: "subjprev", id: "em-subject" }, subject()));

  const encrypted = () => enc.checked;
  function check() {
    const e = to.value.trim(); toMsg.textContent = e && !valid(e) ? "Invalid email address." : "";
    const ok = !!ready;
    [bBoth, bVr, bHcr].forEach(b => { b.disabled = !ok; });
    bEnc.disabled = !ok || pw.value.length < 1;
    bDl.disabled = encrypted() ? !zipped : !ok;
    bMail.disabled = !valid(e);
  }
  paintReady = () => { status.replaceChildren(el("b", null, "Ready: "), `${ready.vr.name}, ${ready.hcr.name}`); check(); };
  enc.addEventListener("change", () => { encBox.hidden = zipBox.hidden = !encrypted(); plainBox.hidden = encrypted(); bNext.hidden = true; queue = [];
    if (!encrypted()) { zipped = null; bZipShare.hidden = true; pw.value = ""; } check(); });
  pw.addEventListener("input", () => { if (zipped) { zipped = null; bZipShare.hidden = true; status.textContent = "Password changed — encrypt again."; } check(); });
  to.addEventListener("input", () => { paintChips(); check(); });

  function afterShare(rec) { const e = to.value.trim(); if (valid(e)) { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(e).catch(() => {}); if (rec) recordUse(e); toast("Recipient copied — paste into To if needed"); paintChips(); } }
  async function deliver(list, text) {
    window.__exportLast = { names: list.map(f => f.name), sizes: list.map(f => f.size), mode: encrypted() ? "zip" : "pdf" };
    if (canShare(list)) {
      window.__exportLast.how = "share";
      try { const p = navigator.share({ files: list, title: subject(), text }); afterShare(true); await p; status.textContent = list.length > 1 ? "Handed both files to the share sheet." : "Handed to the share sheet."; }
      catch (e) { status.textContent = e && e.name === "AbortError" ? "Share cancelled." : "Share failed — use “Download instead”."; }
      return;
    }
    if (list.length > 1 && canShare([list[0]])) { // device shares one file at a time: share the first, queue the rest for the next tap
      window.__exportLast.how = "sequential";
      queue = list.slice(1);
      try { const p = navigator.share({ files: [list[0]], title: subject(), text }); afterShare(true); await p; } catch (e) { if (!(e && e.name === "AbortError")) { status.textContent = "Share failed — use “Download instead”."; return; } }
      bNext.textContent = "Share next: " + queue[0].name; bNext.hidden = false; status.textContent = "This device shares one file at a time — tap “Share next”.";
      return;
    }
    window.__exportLast.how = "download"; download(list); afterShare(true);
    status.textContent = list.length > 1 ? "Both files downloaded." : "Downloaded.";
  }
  bBoth.addEventListener("click", () => ready && deliver([ready.vr, ready.hcr], SHARE_PLAIN));
  bVr.addEventListener("click", () => ready && deliver([ready.vr], SHARE_PLAIN));
  bHcr.addEventListener("click", () => ready && deliver([ready.hcr], SHARE_PLAIN));
  bNext.addEventListener("click", async () => {
    const f = queue.shift(); if (!f) return; bNext.hidden = !queue.length; if (queue.length) bNext.textContent = "Share next: " + queue[0].name;
    try { await navigator.share({ files: [f], title: subject(), text: SHARE_PLAIN }); status.textContent = "Handed to the share sheet."; } catch (e) { status.textContent = e && e.name === "AbortError" ? "Share cancelled." : "Share failed — use “Download instead”."; }
  });
  bEnc.addEventListener("click", async () => {
    if (!ready || !pw.value) return; bEnc.disabled = true; status.textContent = "Encrypting on this device…";
    try { zipped = await encryptZip([ready.vr, ready.hcr], pw.value); pw.value = "";
      status.replaceChildren(el("b", null, "Encrypted: "), `${zipped.name} (${Math.max(1, Math.round(zipped.size / 1024))} KB, AES-256, both PDFs). Password cleared.`);
      bZipShare.hidden = false; window.__exportZip = { name: zipped.name, size: zipped.size, share: canShare([zipped]) };
    } catch (e) { status.textContent = "Could not encrypt: " + (e && e.message || e); }
    check();
  });
  bZipShare.addEventListener("click", () => zipped && deliver([zipped], SHARE_ENC));
  bDl.addEventListener("click", () => { const list = encrypted() ? (zipped ? [zipped] : []) : ready ? [ready.vr, ready.hcr] : []; if (list.length) { download(list); status.textContent = "Downloaded " + list.map(f => f.name).join(" + ") + "."; } });
  bMail.addEventListener("click", () => { const e = to.value.trim(); if (!valid(e)) return; recordUse(e);
    const mt = mailtoURL(e, subject(), encrypted() ? BODY_ENC : BODY_PLAIN); window.__lastMailto = mt; VRExport._nav(mt); });

  wrap.append(files, encRow, encBox, plainBox, zipBox, bNext, status, el("div", { class: "exrow" }, bDl), mail, settings(d));
  paintChips(); check();
  return wrap;
}
function rerender() {
  const det = document.getElementById("em-settings"); if (!det) return; const wasOpen = det.open;
  const n = settings(load()); det.replaceWith(n); n.open = wasOpen;
  const chips = document.getElementById("em-to"); if (chips) chips.dispatchEvent(new Event("input"));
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

const VRExport = window.VRExport = { open, clearAddresses, _nav: url => { window.location.href = url; }, _mailtoURL: mailtoURL, _load: load, _loadLibs: loadLibs, _build: buildFiles };
})();
