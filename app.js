/* V-RISK-10 → HCR-20 V3 guided interview. All data stays in this device's localStorage.
 * No network calls (CSP connect-src 'none'). */
(() => {
"use strict";
const STORE_KEY = "vrhcr.v1.cases";
const APP_VERSION = "1.1.0";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const HCR_BY = Object.fromEntries(HCR.map(h => [h.id, h]));
const VR_BY = Object.fromEntries(VRISK.map(v => [v.id, v]));
const MAP_BY = Object.fromEntries(MAPPING.map(m => [m.v, m]));
const PRIMARY_OF = {};
MAPPING.forEach(m => m.primary.forEach(h => { PRIMARY_OF[h] = m.v; }));
const SCALE_NAME = { H: "Historical", C: "Clinical", R: "Risk management" };
const SETTINGS = [{ v: "inpatient", label: "Inpatient" }, { v: "discharge", label: "At discharge" }, { v: "outpatient", label: "Outpatient" }, { v: "other", label: "Other" }];
const RCTX = [{ v: "out", label: "Community (Out)" }, { v: "in", label: "Institution (In)" }];

/* ---------- storage ---------- */
let cases = load();
function load() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; } }
function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(cases)); }
  catch (e) { toast("Could not save — device storage full?"); }
}
let saveTimer = null, dirty = false;
function touch(c) { c.updated = Date.now(); dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(() => { dirty = false; persist(); }, 150); }
function flush() { clearTimeout(saveTimer); if (dirty) { dirty = false; persist(); } }
window.addEventListener("pagehide", flush);
document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

function newCase() {
  const id = "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return { id, label: "", setting: "inpatient", rContext: "out", created: Date.now(), updated: Date.now(), step: 0,
    v: {}, h: {}, oc: { H: "", C: "", R: "" }, vjudge: { risk: null, rec: null, note: "" },
    final: { formulation: "", scenarios: "", management: "", cp: null, sph: null, iv: null, otherRisks: "", review: "" } };
}

/* ---------- state ---------- */
let cur = null;           // current case object
let stepIdx = 0;
let remSnap = {};         // rem step key -> item ids (stable while on the step)
const ui = { subsOpen: new Set(), notesOpen: new Set(), expanded: new Set() };

const STEPS = [
  { key: "setup", title: "Case setup", group: "Setup" },
  ...VRISK.map(v => ({ key: v.id, title: `V-RISK-10 item ${v.n}`, group: "Interview" })),
  { key: "vjudge", title: "V-RISK-10 judgment", group: "Interview" },
  { key: "remH", title: "Remaining HCR-20 V3 · Historical", group: "Complete remaining HCR-20 V3", scale: "H" },
  { key: "remC", title: "Remaining HCR-20 V3 · Clinical", group: "Complete remaining HCR-20 V3", scale: "C" },
  { key: "remR", title: "Remaining HCR-20 V3 · Risk management", group: "Complete remaining HCR-20 V3", scale: "R" },
  { key: "final", title: "Formulation & final opinions", group: "Conclusion" },
  { key: "report", title: "Report", group: "Conclusion" },
];
const stepOf = key => STEPS.findIndex(s => s.key === key);

/* ---------- derived ---------- */
const hState = id => (cur.h[id] ||= { p: null, r: null, subs: {}, note: "", later: false });
const hRated = id => !!(cur.h[id] && cur.h[id].p);
const hLater = id => !!(cur.h[id] && cur.h[id].later && !cur.h[id].p);
const hStatus = id => hRated(id) ? "done" : hLater(id) ? "later" : "pending";
const vRated = id => cur.v[id] && cur.v[id].score !== undefined && cur.v[id].score !== null;
function vriskTotal(c = cur) {
  let total = 0, scored = 0, dk = 0, unrated = 0;
  VRISK.forEach(v => { const s = c.v[v.id] && c.v[v.id].score;
    if (s === 0 || s === 1 || s === 2) { total += s; scored++; } else if (s === "dk") dk++; else unrated++; });
  return { total, scored, dk, unrated };
}
function hcrCounts(c = cur) {
  const r = { rated: 0, omit: 0, later: 0, pending: 0, sum: 0, scale: { H: 0, C: 0, R: 0 }, scaleRated: { H: 0, C: 0, R: 0 } };
  HCR.forEach(h => { const s = c.h[h.id];
    if (s && s.p) { r.rated++; if (s.p === "O") r.omit++; else { const pts = { N: 0, P: 1, Y: 2 }[s.p]; r.sum += pts; r.scale[h.scale] += pts; r.scaleRated[h.scale]++; } }
    else if (s && s.later) r.later++; else r.pending++; });
  return r;
}
function remItems(scale) {
  return HCR.filter(h => h.scale === scale && (!PRIMARY_OF[h.id] || !hRated(h.id))).map(h => h.id);
}

/* ---------- dom helpers ---------- */
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "text") e.textContent = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 1800); }
function seg(options, value, onPick, { compact = false, label = "", disabled = false, name = "" } = {}) {
  const g = el("div", { class: "seg" + (compact ? " compact" : ""), role: "radiogroup", "aria-label": label || name });
  options.forEach(o => {
    const on = value === o.v;
    g.append(el("button", { type: "button", role: "radio", "aria-checked": on ? "true" : "false", disabled, title: o.long || o.label,
      "data-v": String(o.v), onclick: () => onPick(on ? null : o.v) }, o.short || o.label, o.sub !== undefined ? el("small", null, o.sub) : null));
  });
  return g;
}
function noteField(key, getVal, setVal, placeholder = "Brief, non-identifying note") {
  const open = ui.notesOpen.has(key) || !!getVal();
  const wrap = el("div", { class: "notewrap" });
  if (!open) {
    wrap.append(el("button", { type: "button", class: "tool", onclick: () => { ui.notesOpen.add(key); const n = noteField(key, getVal, setVal, placeholder); wrap.replaceWith(n); $("textarea", n).focus(); } }, "+ Note"));
  } else {
    const ta = el("textarea", { rows: 2, placeholder, "aria-label": "Note", maxlength: 2000 });
    ta.value = getVal() || "";
    ta.addEventListener("input", () => { setVal(ta.value); touch(cur); });
    wrap.append(ta); wrap.style.flexBasis = "100%";
  }
  return wrap;
}

/* ---------- cards ---------- */
function vrCard(id) {
  const v = VR_BY[id]; const s = cur.v[id] || {};
  const status = vRated(id) ? el("span", { class: "status done" }, s.score === "dk" ? "Don't know" : `Scored ${s.score}`) : el("span", { class: "status pending" }, "Not scored");
  const card = el("section", { class: "card vr", "data-vr": id, id: "card-" + id, "aria-label": `V-RISK-10 item ${v.n}` },
    el("div", { class: "card-head" }, el("span", { class: "badge vr" }, `V-RISK-10 · ${v.n}/10`), status),
    el("div", { class: "card-title" }, v.name),
    el("ul", { class: "prompts" }, v.prompts.map(p => el("li", null, p))),
    seg(VR_OPTIONS, s.score ?? null, val => { (cur.v[id] ||= {}).score = val; touch(cur); refreshVR(id); chrome(); if (val !== null && val !== undefined) autoAdvanceHint(); }, { label: v.name }),
    el("div", { class: "card-tools" }, noteField("v:" + id, () => (cur.v[id] || {}).note, t => { (cur.v[id] ||= {}).note = t; })));
  return card;
}
function autoAdvanceHint() { /* rating never auto-advances: interviewer controls pacing */ }
function refreshVR(id) { $$(`[data-vr="${id}"]`).forEach(n => n.replaceWith(vrCard(id))); }

function hcrCard(id, { linked = false } = {}) {
  const h = HCR_BY[id]; const s = hState(id); const st = hStatus(id);
  const statusText = st === "done" ? (s.p === "O" ? "Omitted" : `Rated ${s.p}${s.r ? " · " + s.r : ""}`) : st === "later" ? "Finish later" : "Not rated";
  const set = (fn) => { fn(s); touch(cur); refreshHCR(id); chrome(); };
  const card = el("section", { class: "card hcr" + (linked ? " linked" : ""), "data-hcr": id, id: linked ? null : "card-" + id, "aria-label": `HCR-20 V3 ${id}` },
    el("div", { class: "card-head" }, el("span", { class: "badge hcr" }, `HCR-20 V3 · ${id}`), el("span", { class: "status " + st }, statusText)),
    el("div", { class: "card-title" }, el("span", { class: "code" }, id + " "), h.title),
    el("ul", { class: "prompts" }, h.prompts.map(p => el("li", null, p))),
    el("div", { class: "seg-label" }, "Presence"),
    seg(PRESENCE, s.p, val => set(x => { x.p = val; if (val) x.later = false; if (val === "N" || val === "O") x.r = null; }), { label: `${id} presence` }),
    el("div", { class: "seg-label" }, "Relevance", (s.p === "P" || s.p === "Y") ? "" : el("span", { class: "relhint" }, " — rate when P or Y")),
    seg(RELEVANCE, s.r, val => set(x => { x.r = val; }), { compact: true, label: `${id} relevance`, disabled: !(s.p === "P" || s.p === "Y") }));
  if (h.subs.length) {
    const key = id; const open = ui.subsOpen.has(key);
    const anySubY = h.subs.some(([k]) => s.subs[k] === "Y");
    const ratedSubs = h.subs.filter(([k]) => s.subs[k]).length;
    const btn = el("button", { type: "button", class: "tool", "aria-expanded": open ? "true" : "false",
      onclick: () => { open ? ui.subsOpen.delete(key) : ui.subsOpen.add(key); refreshHCR(id); } },
      `${open ? "▾" : "▸"} Sub-items (${ratedSubs}/${h.subs.length}) · optional`);
    card.append(el("div", { class: "card-tools" }, btn));
    if (open) {
      const box = el("div", { class: "subs" });
      h.subs.forEach(([k, t]) => box.append(el("div", { class: "subrow" }, el("span", { class: "sublabel" }, `${id}${k} ${t}`),
        seg(PRESENCE.map(p => ({ ...p, label: p.v === "O" ? "O" : p.label })), s.subs[k] || null, val => set(x => { if (val) x.subs[k] = val; else delete x.subs[k]; }), { compact: true, label: `${id}${k}` }))));
      card.append(box);
    }
    if (anySubY && s.p !== "Y") card.append(el("div", { class: "hint" }, "A sub-item is rated Y. Per the HCR-20 V3 structure, the overall item is normally rated Y when any sub-item is present — check against your manual."));
  }
  const tools = el("div", { class: "card-tools" },
    noteField("h:" + id, () => s.note, t => { s.note = t; }),
    !s.p ? el("button", { type: "button", class: "tool" + (s.later ? " on" : ""), "aria-pressed": s.later ? "true" : "false",
      onclick: () => { set(x => { x.later = !x.later; }); toast(s.later ? `${id} → Finish later` : `${id} removed from Finish later`); } },
      s.later ? "✓ In Finish later (undo)" : "Skip / Later") : null);
  card.append(tools);
  return card;
}
function refreshHCR(id) {
  $$(`[data-hcr="${id}"]`).forEach(n => n.replaceWith(hcrCard(id, { linked: n.classList.contains("linked") })));
  $$(`[data-chip="${id}"]`).forEach(n => n.replaceWith(chip(n.dataset.owner, id)));
}
function chip(owner, id) {
  const st = hStatus(id); const s = cur.h[id] || {};
  const lab = st === "done" ? (s.p === "O" ? "omitted" : `rated ${s.p}`) : st === "later" ? "later" : "not rated";
  const key = owner + ":" + id; const open = ui.expanded.has(key);
  return el("button", { type: "button", class: "chip", "data-chip": id, "data-owner": owner, "aria-expanded": open ? "true" : "false",
    onclick: () => { open ? ui.expanded.delete(key) : ui.expanded.add(key); render(); } }, `${open ? "▾" : "▸"} also informs ${id} · ${lab}`);
}

/* ---------- screens ---------- */
function renderHome() {
  document.body.classList.add("home");
  $("#bottombar").hidden = true; $("#nav-jump").hidden = true; $("#nav-later").hidden = true;
  $("#tb-title").textContent = "V-RISK-10 → HCR-20 V3 interview";
  $("#tb-sub").textContent = "Saved cases on this device"; $("#progress-bar").style.width = "0";
  const m = $("#main"); m.replaceChildren();
  m.append(
    el("div", { class: "privacy" }, el("span", null, "🔒"), el("div", null, el("b", null, "No data leaves this device. "), "Cases are stored only in this browser's local storage. No server, no analytics, no network requests. Use initials or a code — never names, MRNs, or dates of birth.")),
    el("button", { type: "button", class: "btn primary block", id: "btn-new", onclick: () => { const c = newCase(); cases[c.id] = c; persist(); openCase(c.id, 0); } }, "+ New case"));
  const ids = Object.values(cases).sort((a, b) => b.updated - a.updated);
  m.append(el("h2", null, `Saved cases (${ids.length})`));
  if (!ids.length) m.append(el("p", { class: "empty" }, "No saved cases yet."));
  const ul = el("ul", { class: "caselist" });
  ids.forEach(c => {
    const vt = vriskTotal(c), hc = hcrCounts(c);
    ul.append(el("li", { class: "caseitem" },
      el("button", { type: "button", class: "ci-main", onclick: () => openCase(c.id) },
        el("div", { class: "ci-label" }, c.label || "(unlabelled)"),
        el("div", { class: "ci-meta" }, `V-RISK-10 ${vt.total}/20 (${vt.scored + vt.dk}/10) · HCR ${hc.rated}/20 rated · ${hc.later} later`),
        el("div", { class: "ci-meta" }, "Edited " + new Date(c.updated).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }))),
      el("button", { type: "button", class: "btn", onclick: () => openCase(c.id) }, "Resume")));
  });
  m.append(ul);
  const file = el("input", { type: "file", accept: "application/json,.json", hidden: true, onchange: e => importFile(e.target.files[0]) });
  m.append(el("div", { class: "panel stack" },
    el("h3", null, "Transfer"),
    el("p", { class: "small muted" }, "Import a case exported from this app (JSON). Export is on each case's Report screen."),
    file, el("button", { type: "button", class: "btn block", onclick: () => file.click() }, "Import case (JSON)"),
    el("button", { type: "button", class: "btn block", id: "btn-clear-addr", onclick: () => window.VREmail && window.VREmail.clearAddresses(() => renderHome()) }, "Clear saved email addresses"),
    el("button", { type: "button", class: "btn danger block", id: "btn-erase-all", onclick: eraseAll }, "Erase all cases & addresses on this device")));
  m.append(aboutPanel());
}
function aboutPanel() {
  return el("details", { class: "panel" }, el("summary", null, el("b", null, "About, sources & copyright")),
    el("p", { class: "small" }, "V-RISK-10: Hartvig et al. (2011) European Psychiatry 26:92–99; Roaldset, Hartvig & Bjørkly (2011) Psychiatry Research 187:203–209. © SIFER / Oslo University Hospital. 10 items rated No (0) / Maybe-moderate (1) / Yes (2) / Don't know; total 0–20; overall clinical evaluation Low / Moderate / High. Only short item names are shown; prompts are original. Use the official checklist's scoring examples."),
    el("p", { class: "small" }, "HCR-20 V3: Douglas, Hart, Webster & Belfrage (2013), Mental Health, Law, and Policy Institute, Simon Fraser University. Only short item titles are shown; prompts are original and are not the manual's definitions or indicators. Ratings follow your licensed HCR-20 V3 manual. HCR-20 V3 is structured professional judgment and has no numeric cut-off."),
    el("p", { class: "small" }, "The V-RISK-10 → HCR-20 V3 pairings are a clinical interview aid written for this app, not part of either instrument."),
    el("p", { class: "small muted" }, "App version " + APP_VERSION + ". Works offline once loaded. Add to Home Screen to install."));
}

function eraseAll() {
  if (!Object.keys(cases).length && !localStorage.getItem("vrhcr.v1.email")) { toast("Nothing to erase"); return; }
  if (!confirm("Erase ALL saved cases and saved email addresses on this device? This cannot be undone.")) return;
  cases = {}; localStorage.removeItem(STORE_KEY); localStorage.removeItem("vrhcr.v1.email"); cur = null; toast("All cases and saved email addresses erased"); renderHome();
}
function wipeCase() {
  if (!confirm(`Wipe case "${cur.label || "(unlabelled)"}" from this device? This cannot be undone.`)) return;
  delete cases[cur.id]; persist(); cur = null; toast("Case wiped"); location.hash = ""; renderHome();
}

function openCase(id, step) {
  cur = cases[id]; if (!cur) return renderHome();
  stepIdx = step ?? Math.min(cur.step || 0, STEPS.length - 1);
  remSnap = {}; ui.expanded.clear();
  document.body.classList.remove("home");
  $("#bottombar").hidden = false; $("#nav-jump").hidden = false; $("#nav-later").hidden = false;
  history.replaceState(null, "", "#case=" + id);
  render(); window.scrollTo(0, 0);
}
function go(i, focusId) {
  if (i < 0 || i >= STEPS.length) return;
  flush(); stepIdx = i; cur.step = i; touch(cur);
  const k = STEPS[i].key; if (k.startsWith("rem")) delete remSnap[k];
  render();
  if (focusId) {
    const t = document.getElementById("card-" + focusId) || $(`[data-hcr="${focusId}"]`) || $(`[data-vr="${focusId}"]`);
    if (t) { t.scrollIntoView({ block: "start" }); t.animate([{ boxShadow: "0 0 0 4px #6C9BD2" }, { boxShadow: "0 0 0 0 transparent" }], { duration: 1200 }); }
  } else window.scrollTo(0, 0);
}

function chrome() {
  if (!cur) return;
  const vt = vriskTotal(), hc = hcrCounts();
  const done = vt.scored + vt.dk + hc.rated;
  $("#progress-bar").style.width = Math.round(done / 30 * 100) + "%";
  $("#tb-title").textContent = `${cur.label || "(unlabelled)"} · ${STEPS[stepIdx].title}`;
  $("#tb-sub").textContent = `V-RISK-10 ${vt.total}/20 · ${vt.scored + vt.dk}/10 answered · HCR ${hc.rated}/20 rated`;
  const lc = $("#later-count"); lc.textContent = hc.later; lc.classList.toggle("zero", hc.later === 0);
  $("#nav-later").setAttribute("aria-label", `Finish later queue: ${hc.later} items`);
  $("#nav-back").disabled = stepIdx === 0;
  const nx = $("#nav-next");
  nx.disabled = stepIdx === STEPS.length - 1;
  nx.textContent = stepIdx === STEPS.length - 2 ? "Report ›" : stepIdx === STEPS.length - 1 ? "Done" : "Next ›";
  $("#step-pos").textContent = `${stepIdx + 1} / ${STEPS.length}`;
  const vs = $("#vtotal-live"); if (vs) vs.replaceWith(vScoreBox());
}

function render() {
  if (!cur) return renderHome();
  const step = STEPS[stepIdx]; const m = $("#main"); m.replaceChildren();
  if (step.key === "setup") renderSetup(m);
  else if (VR_BY[step.key]) renderVStep(m, step.key);
  else if (step.key === "vjudge") renderVJudge(m);
  else if (step.key.startsWith("rem")) renderRem(m, step);
  else if (step.key === "final") renderFinal(m);
  else if (step.key === "report") renderReport(m);
  chrome();
}

function renderSetup(m) {
  const inp = el("input", { type: "text", id: "case-label", maxlength: 16, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", placeholder: "e.g. JD-07 or T-0412" });
  inp.value = cur.label;
  const warn = el("div", { class: "notice", hidden: true }, "This looks like it could identify a person. Use initials or a code — no names, MRN, or DOB.");
  const check = () => { const v = inp.value.trim(); warn.hidden = !(/\d{6,}/.test(v) || /^[A-Za-z]{3,}\s+[A-Za-z]{3,}/.test(v) || /\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}/.test(v)); };
  inp.addEventListener("input", () => { cur.label = inp.value.trim(); touch(cur); check(); chrome(); }); check();
  m.append(
    el("h1", null, "Case setup"),
    el("div", { class: "privacy" }, el("span", null, "🔒"), el("div", null, el("b", null, "No data leaves this device. "), "Autosaves locally as you go.")),
    el("label", { class: "field" }, el("span", null, "Case label (initials or code only)"), inp), warn,
    el("div", { class: "seg-label" }, "Assessment setting"),
    seg(SETTINGS, cur.setting, v => { cur.setting = v; touch(cur); render(); }, { compact: true, label: "Setting" }),
    el("div", { class: "seg-label" }, "HCR-20 V3 R-scale context"),
    seg(RCTX, cur.rContext, v => { cur.rContext = v; touch(cur); render(); }, { compact: true, label: "R context" }),
    el("p", { class: "small muted" }, "R items are rated for the context you are planning for (community or continued institution)."),
    el("div", { class: "panel small" },
      el("p", null, el("b", null, "How this works. "), "Each ", el("span", { class: "badge vr" }, "V-RISK-10"), " item (rose) is followed by the ", el("span", { class: "badge hcr" }, "HCR-20 V3"), " items (green) that the same conversation informs. Score V-RISK-10 as you go; rate HCR items now or tap ", el("b", null, "Skip / Later"), "."),
      el("p", null, "Unpaired and skipped HCR items are collected in ", el("b", null, "Complete remaining HCR-20 V3"), ". You can leave at any time — everything autosaves; resume from the case list."),
      el("p", null, "HCR-20 V3 ratings follow your licensed manual; prompts here are original and are not the manual's definitions.")),
    el("button", { type: "button", class: "btn danger block", id: "btn-wipe", onclick: wipeCase }, "Wipe this case"));
}

function renderVStep(m, vid) {
  const v = VR_BY[vid]; const map = MAP_BY[vid];
  const phases = { History: "History · items 1–5", Current: "Current presentation · items 6–8", Future: "Future · items 9–10" };
  m.append(el("div", { class: "phase" }, phases[v.phase]));
  m.append(vrCard(vid));
  map.primary.forEach(h => m.append(hcrCard(h, { linked: true })));
  if (map.related.length) {
    const chips = el("div", { class: "chips" }, map.related.map(h => chip(vid, h)));
    m.append(chips);
    map.related.forEach(h => { if (ui.expanded.has(vid + ":" + h)) m.append(hcrCard(h, { linked: true })); });
  }
  if (!map.primary.length) m.append(el("p", { class: "why" }, "No HCR-20 V3 item is paired directly with this item; the related items above share the rating made elsewhere."));
  m.append(el("details", { class: "why-d" }, el("summary", null, "Why these HCR-20 V3 items?"), el("p", null, map.why)));
}

function vScoreBox() {
  const vt = vriskTotal();
  const extra = [];
  if (vt.dk) extra.push(`${vt.dk} don't know`);
  if (vt.unrated) extra.push(`${vt.unrated} not scored`);
  return el("div", { class: "score vr", id: "vtotal-live" }, el("div", { class: "small" }, "V-RISK-10 total"),
    el("div", { class: "big", id: "vtotal" }, `${vt.total} / 20`),
    el("div", { class: "small" }, `${vt.scored} of 10 items scored` + (extra.length ? ` · ${extra.join(", ")}` : "")));
}
function renderVJudge(m) {
  m.append(el("h1", null, "V-RISK-10 overall clinical evaluation"),
    el("div", { class: "scorebox" }, vScoreBox()),
    el("div", { class: "seg-label" }, "Clinician judgment of violence risk"),
    seg(LMH, cur.vjudge.risk, val => { cur.vjudge.risk = val; touch(cur); render(); }, { label: "V-RISK-10 risk judgment" }),
    el("div", { class: "seg-label" }, "Suggested next step"),
    el("div", { class: "stack" }, ...VR_REC.map(o => seg([o], cur.vjudge.rec, val => { cur.vjudge.rec = val; touch(cur); render(); }, { label: o.label }))),
    el("p", { class: "small muted" }, "The total is a screening aid; the judgment is clinical and is not derived from the total."),
    el("label", { class: "field" }, el("span", null, "Justification (brief)"), (() => { const t = el("textarea", { rows: 3, maxlength: 2000 }); t.value = cur.vjudge.note; t.addEventListener("input", () => { cur.vjudge.note = t.value; touch(cur); }); return t; })()));
  const hc = hcrCounts();
  m.append(el("div", { class: "panel small" }, `HCR-20 V3 so far: ${hc.rated}/20 rated, ${hc.later} in Finish later, ${hc.pending} not yet rated. `,
    "Next: complete the remaining HCR-20 V3 items, or jump straight to the ", el("button", { type: "button", class: "tool", onclick: () => go(stepOf("report")) }, "Report"), "."));
}

function renderRem(m, step) {
  if (!remSnap[step.key]) remSnap[step.key] = remItems(step.scale);
  const items = remSnap[step.key];
  m.append(el("div", { class: "scalehead" }, el("span", { class: "badge hcr" }, "HCR-20 V3"), el("h2", null, `${SCALE_NAME[step.scale]} scale`)));
  m.append(el("p", { class: "small muted" }, "Items not paired with a V-RISK-10 item, plus any skipped or not yet rated."));
  if (!items.length) m.append(el("p", { class: "empty" }, `All ${SCALE_NAME[step.scale]} items are rated.`));
  items.forEach(h => m.append(hcrCard(h)));
  const rated = HCR.filter(h => h.scale === step.scale && !items.includes(h.id) && hRated(h.id));
  if (rated.length) m.append(el("p", { class: "small muted" }, "Already rated in the interview: " + rated.map(h => `${h.id} ${cur.h[h.id].p}`).join(" · ")));
  const t = el("textarea", { rows: 2, maxlength: 2000, placeholder: "Optional" }); t.value = cur.oc[step.scale] || "";
  t.addEventListener("input", () => { cur.oc[step.scale] = t.value; touch(cur); });
  m.append(el("label", { class: "field" }, el("span", null, `Other considerations (${step.scale})`), t));
}

function area(obj, key, label, rows = 3, ph = "") {
  const t = el("textarea", { rows, maxlength: 4000, placeholder: ph, id: "f-" + key }); t.value = obj[key] || "";
  t.addEventListener("input", () => { obj[key] = t.value; touch(cur); });
  return el("label", { class: "field" }, el("span", null, label), t);
}
function renderFinal(m) {
  const hc = hcrCounts(); const f = cur.final;
  m.append(el("h1", null, "Formulation & final opinions"), el("span", { class: "badge hcr" }, "HCR-20 V3"));
  if (hc.later || hc.pending) m.append(el("div", { class: "notice" }, `${hc.later + hc.pending} HCR-20 V3 item(s) not yet rated (${hc.later} in Finish later). Summary ratings can be recorded now and revised when the remaining items are completed.`));
  m.append(
    area(f, "formulation", "Formulation (brief)", 4, "Key drivers of violence risk for this person"),
    area(f, "scenarios", "Risk scenarios", 3, "Most plausible scenario(s): nature, victims, triggers"),
    area(f, "management", "Management plan", 3, "Monitoring, treatment, supervision, victim safety"),
    el("div", { class: "seg-label" }, "Case prioritization"),
    seg(LMH, f.cp, v => { f.cp = v; touch(cur); render(); }, { label: "Case prioritization" }),
    el("div", { class: "seg-label" }, "Risk of serious physical harm"),
    seg(LMH, f.sph, v => { f.sph = v; touch(cur); render(); }, { label: "Serious physical harm" }),
    el("div", { class: "seg-label" }, "Imminent violence"),
    seg(LMH, f.iv, v => { f.iv = v; touch(cur); render(); }, { label: "Imminent violence" }),
    area(f, "otherRisks", "Other risks indicated (optional)", 2, "e.g. self-harm, victimization"),
    area(f, "review", "Case review / re-assessment (optional)", 1, "e.g. in 3 months or on change in status"));
}

/* ---------- report ---------- */
const VR_TXT = s => s === 0 ? "No (0)" : s === 1 ? "Maybe/moderate (1)" : s === 2 ? "Yes (2)" : s === "dk" ? "Don't know" : "Not scored";
const LMH_TXT = { L: "Low", M: "Moderate", H: "High" };
const P_TXT = { N: "N", P: "P", Y: "Y", O: "Omitted" };
const SET_TXT = Object.fromEntries(SETTINGS.map(s => [s.v, s.label]));
function txt(s) { return el("span", { class: "pre" }, s || "—"); }
function buildReport() {
  const vt = vriskTotal(), hc = hcrCounts(), f = cur.final;
  const r = el("article", { class: "report", id: "report" });
  r.append(el("h1", null, "Violence risk assessment summary"),
    el("dl", { class: "kv" }, el("dt", null, "Case"), el("dd", null, cur.label || "(unlabelled)"),
      el("dt", null, "Setting"), el("dd", null, SET_TXT[cur.setting] || "—"),
      el("dt", null, "Instruments"), el("dd", null, "V-RISK-10 (screen); HCR-20 V3 (structured professional judgment)"),
      el("dt", null, "Status"), el("dd", null, `V-RISK-10 ${vt.scored + vt.dk}/10 answered; HCR-20 V3 ${hc.rated}/20 rated` + (hc.later + hc.pending ? ` — incomplete (${hc.later} deferred, ${hc.pending} pending)` : " — complete"))));
  // Section 1
  r.append(el("h2", { class: "vr" }, "Section 1 · V-RISK-10"));
  const t1 = el("table", null, el("thead", null, el("tr", null, el("th", null, "#"), el("th", null, "Item"), el("th", null, "Rating"))));
  const b1 = el("tbody"); VRISK.forEach(v => { const s = cur.v[v.id] || {};
    b1.append(el("tr", null, el("td", { class: "c" }, v.n), el("td", null, v.name, s.note ? el("div", { class: "rnote" }, s.note) : null), el("td", null, VR_TXT(s.score)))); });
  t1.append(b1); r.append(t1);
  r.append(el("dl", { class: "kv" },
    el("dt", null, "Total score"), el("dd", { id: "rep-vtotal" }, `${vt.total} / 20` + (vt.dk || vt.unrated ? ` (${vt.scored} items scored; ${vt.dk} don't know; ${vt.unrated} not scored)` : "")),
    el("dt", null, "Clinical evaluation"), el("dd", null, cur.vjudge.risk ? LMH_TXT[cur.vjudge.risk] + " risk" : "Not recorded"),
    el("dt", null, "Suggested next step"), el("dd", null, (VR_REC.find(o => o.v === cur.vjudge.rec) || {}).label || "Not recorded"),
    el("dt", null, "Justification"), el("dd", null, txt(cur.vjudge.note))));
  // Section 2
  r.append(el("h2", { class: "hcr sec2" }, "Section 2 · HCR-20 V3"));
  r.append(el("p", { class: "small" }, `Presence: N = not present, P = possibly/partially present, Y = present. Relevance: Low/Moderate/High. R items rated for ${cur.rContext === "in" ? "institutional (In)" : "community (Out)"} context.`));
  ["H", "C", "R"].forEach(sc => {
    r.append(el("h3", null, `${SCALE_NAME[sc]} scale`));
    const t = el("table", null, el("thead", null, el("tr", null, el("th", null, "Item"), el("th", null, "Presence"), el("th", null, "Sub-items"), el("th", null, "Relevance"))));
    const b = el("tbody");
    HCR.filter(h => h.scale === sc).forEach(h => { const s = cur.h[h.id] || {}; const st = hStatus(h.id);
      const pres = st === "done" ? (s.p === "O" ? el("span", { class: "tag omit" }, "Omitted") : P_TXT[s.p]) : st === "later" ? el("span", { class: "tag later" }, "Deferred") : el("span", { class: "tag pending" }, "Pending");
      const subs = h.subs.filter(([k]) => s.subs && s.subs[k]).map(([k]) => `${k}:${s.subs[k] === "O" ? "Omit" : s.subs[k]}`).join(" ");
      b.append(el("tr", { "data-row": h.id }, el("td", null, el("b", null, h.id + " "), h.title, s.note ? el("div", { class: "rnote" }, s.note) : null), el("td", { class: "c" }, pres), el("td", { class: "c" }, subs || "—"),
        el("td", { class: "c" }, s.r ? LMH_TXT[s.r] : "—"))); });
    t.append(b); r.append(t);
    if (cur.oc[sc]) r.append(el("p", { class: "small" }, el("b", null, `Other considerations (${sc}): `), txt(cur.oc[sc])));
  });
  r.append(el("h3", null, "Formulation, scenarios and management"),
    el("dl", { class: "kv" }, el("dt", null, "Formulation"), el("dd", null, txt(f.formulation)),
      el("dt", null, "Scenarios"), el("dd", null, txt(f.scenarios)),
      el("dt", null, "Management"), el("dd", null, txt(f.management))));
  r.append(el("h3", null, "Summary risk ratings"),
    el("dl", { class: "kv" }, el("dt", null, "Case prioritization"), el("dd", null, LMH_TXT[f.cp] || "Not recorded"),
      el("dt", null, "Serious physical harm"), el("dd", null, LMH_TXT[f.sph] || "Not recorded"),
      el("dt", null, "Imminent violence"), el("dd", null, LMH_TXT[f.iv] || "Not recorded"),
      el("dt", null, "Other risks"), el("dd", null, txt(f.otherRisks)),
      el("dt", null, "Review"), el("dd", null, txt(f.review))));
  const nonOmit = hc.rated - hc.omit;
  r.append(el("p", { class: "small", id: "rep-hsum" }, el("b", null, "Descriptive item count (not interpretive): "),
    `N=0, P=1, Y=2 summed over ${nonOmit} rated, non-omitted items = ${hc.sum} (H ${hc.scale.H}, C ${hc.scale.C}, R ${hc.scale.R}). HCR-20 V3 is structured professional judgment; this count has no cut-off and does not determine the summary risk ratings.`));
  r.append(el("div", { class: "foot" }, "HCR-20 V3 © Douglas, Hart, Webster & Belfrage (2013); ratings follow the evaluator's licensed manual. V-RISK-10 © SIFER, Oslo University Hospital. Item pairings and prompts are an interview aid created for this app. Generated on-device; no data left this device."));
  return r;
}
function renderReport(m) {
  const vt = vriskTotal(), hc = hcrCounts();
  m.append(el("div", { class: "scorebox noprint" }, vScoreBox(),
    el("div", { class: "score hcr" }, el("div", { class: "small" }, "HCR-20 V3"), el("div", { class: "big", id: "hrated" }, `${hc.rated} / 20`),
      el("div", { class: "small" }, `rated · ${hc.later} later · ${hc.pending} pending`))));
  m.append(el("div", { class: "row noprint actions" },
    el("button", { type: "button", class: "btn primary", id: "btn-print", onclick: doPrint }, "Print / Save PDF"),
    el("button", { type: "button", class: "btn", id: "btn-export", onclick: exportJSON }, "Export JSON"),
    el("button", { type: "button", class: "btn", id: "btn-email", onclick: () => window.VREmail.open() }, "✉ Email (encrypted)"),
    hc.later + hc.pending ? el("button", { type: "button", class: "btn", onclick: () => openLater() }, `Finish later (${hc.later + hc.pending})`) : null));
  m.append(buildReport());
}
function doPrint() {
  const t = document.title; document.title = `Risk-summary_${(cur.label || "case").replace(/[^\w-]/g, "")}`;
  window.print(); setTimeout(() => { document.title = t; }, 500);
}
async function exportJSON() {
  flush();
  const data = JSON.stringify({ format: "vrisk-hcr20-interview", version: 1, app: APP_VERSION, exported: new Date().toISOString(), case: cur }, null, 2);
  const name = `vrisk-hcr20_${(cur.label || "case").replace(/[^\w-]/g, "")}.json`;
  const blob = new Blob([data], { type: "application/json" });
  try {
    const file = new File([blob], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  const a = el("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast("Exported " + name);
}
function importFile(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (d.format !== "vrisk-hcr20-interview" || !d.case || !d.case.id || typeof d.case.v !== "object" || typeof d.case.h !== "object") throw new Error("bad");
      const c = Object.assign(newCase(), d.case);
      if (cases[c.id] && !confirm(`A case with this ID ("${cases[c.id].label}") exists. Replace it?`)) { c.id = newCase().id; }
      cases[c.id] = c; persist(); toast("Imported " + (c.label || "case")); renderHome();
    } catch { alert("That file is not a case exported from this app."); }
  };
  rd.readAsText(file);
}

/* ---------- sheets ---------- */
function openSheet(title, body) {
  $("#sheet-title").textContent = title; $("#sheet-body").replaceChildren(body); $("#sheet").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeSheet() { $("#sheet").hidden = true; document.body.style.overflow = ""; }
$$("#sheet [data-close]").forEach(b => b.addEventListener("click", closeSheet));
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });

function locate(id) {
  if (VR_BY[id]) return stepOf(id);
  return PRIMARY_OF[id] ? stepOf(PRIMARY_OF[id]) : stepOf("rem" + HCR_BY[id].scale);
}
function jumpItem(id, extra) {
  const dot = VR_BY[id] ? el("span", { class: "dot vr" + (vRated(id) ? " done" : "") }) : el("span", { class: "dot " + hStatus(id) });
  const label = VR_BY[id] ? `${VR_BY[id].n}. ${VR_BY[id].name}` : `${id} ${HCR_BY[id].title}`;
  const right = VR_BY[id] ? (vRated(id) ? VR_TXT(cur.v[id].score) : "") : (hRated(id) ? P_TXT[cur.h[id].p] : hLater(id) ? "later" : "");
  return el("button", { type: "button", class: "jumpitem" + (VR_BY[id] ? "" : " sub"), "data-jump": id,
    onclick: () => { closeSheet(); const s = extra ?? locate(id); go(s, id); } }, dot, el("span", null, label), el("span", { class: "ji-r" }, right));
}
function openJump() {
  const b = el("div");
  const stepBtn = (k, label) => el("button", { type: "button", class: "jumpitem", onclick: () => { closeSheet(); go(stepOf(k)); } }, el("span", { class: "dot" + (stepIdx === stepOf(k) ? " done" : "") }), el("span", null, label));
  b.append(stepBtn("setup", "Case setup"));
  b.append(el("div", { class: "jumpgroup" }, "Interview · V-RISK-10 with paired HCR-20 V3"));
  VRISK.forEach(v => { b.append(jumpItem(v.id)); MAP_BY[v.id].primary.forEach(h => b.append(jumpItem(h, stepOf(v.id)))); });
  b.append(stepBtn("vjudge", "V-RISK-10 judgment"));
  b.append(el("div", { class: "jumpgroup" }, "Complete remaining HCR-20 V3"));
  HCR.filter(h => !PRIMARY_OF[h.id]).forEach(h => b.append(jumpItem(h.id, stepOf("rem" + h.scale))));
  ["H", "C", "R"].forEach(sc => b.append(stepBtn("rem" + sc, `${SCALE_NAME[sc]} — all remaining/unrated`)));
  b.append(el("div", { class: "jumpgroup" }, "Conclusion"));
  b.append(stepBtn("final", "Formulation & final opinions"), stepBtn("report", "Report"));
  openSheet("Jump to", b);
}
function openLater() {
  const later = HCR.filter(h => hLater(h.id)), pending = HCR.filter(h => hStatus(h.id) === "pending"), vpend = VRISK.filter(v => !vRated(v.id));
  const b = el("div");
  b.append(el("div", { class: "jumpgroup" }, `Finish later (${later.length})`));
  if (!later.length) b.append(el("p", { class: "empty" }, "Nothing deferred."));
  later.forEach(h => b.append(jumpItem(h.id, stepOf("rem" + h.scale))));
  b.append(el("div", { class: "jumpgroup" }, `HCR-20 V3 not yet rated (${pending.length})`));
  if (!pending.length) b.append(el("p", { class: "empty" }, "None."));
  pending.forEach(h => b.append(jumpItem(h.id)));
  if (vpend.length) { b.append(el("div", { class: "jumpgroup" }, `V-RISK-10 not scored (${vpend.length})`)); vpend.forEach(v => b.append(jumpItem(v.id))); }
  if (later.length || pending.length) b.append(el("button", { type: "button", class: "btn primary block mt", onclick: () => { closeSheet(); go(stepOf("remH")); } }, "Work through remaining items"));
  openSheet("Finish later", b);
}

/* ---------- wiring ---------- */
$("#nav-home").addEventListener("click", () => { closeSheet(); flush(); cur = null; history.replaceState(null, "", location.pathname + location.search); renderHome(); window.scrollTo(0, 0); });
$("#nav-back").addEventListener("click", () => go(stepIdx - 1));
$("#nav-next").addEventListener("click", () => go(stepIdx + 1));
$("#nav-jump").addEventListener("click", openJump);
$("#nav-later").addEventListener("click", openLater);
document.addEventListener("keydown", e => {
  if (!cur || !$("#sheet").hidden || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.altKey && e.key === "ArrowRight") go(stepIdx + 1);
  if (e.altKey && e.key === "ArrowLeft") go(stepIdx - 1);
});

const hm = /#case=([\w]+)/.exec(location.hash);
if (hm && cases[hm[1]]) openCase(hm[1]); else renderHome();

if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
window.__app = { get cur() { return cur; }, vriskTotal: () => vriskTotal(), hcrCounts: () => hcrCounts(), STEPS,
  el, toast, openSheet, closeSheet, hStatus: id => hStatus(id), SCALE_NAME, SET_TXT, VR_TXT, LMH_TXT, P_TXT, APP_VERSION, flush };
})();
