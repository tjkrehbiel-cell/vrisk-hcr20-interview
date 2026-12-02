/* V-RISK-10 → HCR-20 V3 inpatient exam tool, v2 (single-session, glance cues).
 * All data stays in this device's localStorage. No network calls (CSP connect-src 'none'). */
(() => {
"use strict";
const KEY = "vrhcr.v2.session";
const LEGACY = "vrhcr.v1.cases";
const APP_VERSION = "3.0.1";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const HCR_BY = Object.fromEntries(HCR.map(h => [h.id, h]));
const VR_BY = Object.fromEntries(VRISK.map(v => [v.id, v]));
const MAP_BY = Object.fromEntries(MAPPING.map(m => [m.v, m]));
const PRIMARY_OF = {}; MAPPING.forEach(m => m.primary.forEach(h => { PRIMARY_OF[h] = m.v; }));
const UNMAPPED = HCR.filter(h => !PRIMARY_OF[h.id]).map(h => h.id);
const SCALE_NAME = { H: "Historical", C: "Clinical", R: "Risk management (institutional)" };
const SETTING_TXT = { admission: "Admission", discharge: "Discharge" };

/* ---------- session storage ---------- */
let S = load();
function blank() { return { v2: true, setting: null, examAt: null, timer: { accum: 0, since: null, done: false }, step: 0, v: {}, h: {}, vjudge: { risk: null, rec: null }, final: { cp: null, sph: null, iv: null, formulation: "" } }; }
function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v2) return Object.assign(blank(), d); } catch {} return blank(); }
let dirty = false, saveT = null;
function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Could not save — storage full?"); } }
function touch() { dirty = true; clearTimeout(saveT); saveT = setTimeout(() => { dirty = false; persist(); }, 120); }
function flush() { clearTimeout(saveT); if (dirty) { dirty = false; persist(); } }
window.addEventListener("pagehide", flush);
document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
const started = () => !!S.setting && !!S.examAt;

/* ---------- time ---------- */
const pad = n => String(n).padStart(2, "0");
function localISO(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function durationMs() { const t = S.timer; return t.accum + (t.since ? Date.now() - t.since : 0); }
function fmtClock(ms) { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600); return (h ? h + ":" + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ":" + pad(s % 60); }
function fmtDuration(ms) { const m = Math.round(ms / 60000); if (ms < 60000) return `${Math.round(ms / 1000)} s`; return m >= 60 ? `${Math.floor(m / 60)} h ${pad(m % 60)} min` : `${m} min`; }
function examStamp() { return S.examAt ? S.examAt.replace("T", " ").replace(/(\d\d):(\d\d)$/, "$1$2") : ""; }   // YYYY-MM-DD HHMM
function examHuman() { if (!S.examAt) return "—"; const [d, t] = S.examAt.split("T"); return `${d} ${t}`; }
function pauseTimer() { const t = S.timer; if (t.since) { t.accum += Date.now() - t.since; t.since = null; touch(); } }
function runTimer() { const t = S.timer; if (!t.since) { t.since = Date.now(); t.done = false; touch(); } }

/* ---------- derived ---------- */
const hS = id => (S.h[id] ||= { p: null, r: null, subs: {}, note: "", later: false });
const hRated = id => !!(S.h[id] && S.h[id].p);
const hLater = id => !!(S.h[id] && S.h[id].later && !S.h[id].p);
const hStatus = id => hRated(id) ? "done" : hLater(id) ? "later" : "pending";
const vRated = id => S.v[id] && S.v[id].score !== undefined && S.v[id].score !== null;
const vLater = id => !!(S.v[id] && S.v[id].later && !vRated(id));
const vStatus = id => vRated(id) ? "done" : vLater(id) ? "later" : "pending";
function vriskTotal() {
  let total = 0, scored = 0, dk = 0, unrated = 0;
  VRISK.forEach(v => { const s = S.v[v.id] && S.v[v.id].score; if (s === 0 || s === 1 || s === 2) { total += s; scored++; } else if (s === "dk") dk++; else unrated++; });
  return { total, scored, dk, unrated };
}
function hcrCounts() {
  const r = { rated: 0, omit: 0, later: 0, pending: 0, sum: 0, scale: { H: 0, C: 0, R: 0 } };
  HCR.forEach(h => { const s = S.h[h.id];
    if (s && s.p) { r.rated++; if (s.p === "O") r.omit++; else { const pts = { N: 0, P: 1, Y: 2 }[s.p]; r.sum += pts; r.scale[h.scale] += pts; } }
    else if (s && s.later) r.later++; else r.pending++; });
  return r;
}
const laterCount = () => HCR.filter(h => hLater(h.id)).length + VRISK.filter(v => vLater(v.id)).length;

/* ---------- dom ---------- */
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 1600); }
function seg(options, value, onPick, { label = "", disabled = false, cls = "" } = {}) {
  const g = el("div", { class: "seg " + cls, role: "radiogroup", "aria-label": label });
  options.forEach(o => { const on = value === o.v;
    g.append(el("button", { type: "button", role: "radio", "aria-checked": on ? "true" : "false", disabled, title: o.long || o.label, "aria-label": `${label} ${o.long || o.label}`.trim(),
      "data-v": String(o.v), onclick: () => onPick(on ? null : o.v) }, o.label)); });
  return g;
}

/* ---------- rows ---------- */
const openNotes = new Set();
function noteBtn(key, obj, after) {
  const has = !!(obj.note && obj.note.trim());
  return el("button", { type: "button", class: "ico" + (has ? " has" : ""), "aria-label": "Note", "aria-expanded": openNotes.has(key) ? "true" : "false",
    onclick: () => { openNotes.has(key) ? openNotes.delete(key) : openNotes.add(key); after(); } }, "✎");
}
function noteBox(key, obj) {
  if (!openNotes.has(key)) return null;
  const t = el("textarea", { rows: 2, maxlength: 1000, "aria-label": "Note", class: "note" }); t.value = obj.note || "";
  t.addEventListener("input", () => { obj.note = t.value; touch(); });
  setTimeout(() => t.focus(), 0);
  return t;
}
function vRow(id, onDone) {
  const v = VR_BY[id]; const s = (S.v[id] ||= {});
  const redo = () => { refresh(`[data-vr="${id}"]`, () => vRow(id, onDone)); chrome(); };
  return el("section", { class: "row vr", "data-vr": id, id: "card-" + id },
    el("div", { class: "rhead" }, el("span", { class: "badge vr" }, `V${v.n}`), el("b", { class: "rtitle" }, v.name), el("span", { class: "cue" }, v.cue)),
    el("div", { class: "rctl" },
      seg(VR_OPTIONS, s.score ?? null, val => { s.score = val; if (val !== null) s.later = false; touch(); redo(); if (val !== null && onDone) onDone(); }, { label: `V${v.n}`, cls: "vseg" }),
      noteBtn("v" + id, s, redo),
      !vRated(id) ? el("button", { type: "button", class: "ico later" + (s.later ? " on" : ""), "aria-pressed": s.later ? "true" : "false", "aria-label": "Skip / later", onclick: () => { s.later = !s.later; touch(); redo(); } }, "⏭") : null),
    noteBox("v" + id, s));
}
function hRow(id, onDone) {
  const h = HCR_BY[id]; const s = hS(id);
  const redo = () => { refresh(`[data-hcr="${id}"]`, () => hRow(id, onDone)); chrome(); };
  const relOn = s.p === "P" || s.p === "Y";
  const maybeDone = () => { if (onDone && (s.p === "N" || s.p === "O" || ((s.p === "P" || s.p === "Y") && s.r))) onDone(); };
  const row = el("section", { class: "row hcr", "data-hcr": id, id: "card-" + id },
    el("div", { class: "rhead" }, el("span", { class: "badge hcr" }, id), el("b", { class: "rtitle" }, h.title), el("span", { class: "cue" }, h.cue)),
    el("div", { class: "rctl" },
      seg(PRESENCE, s.p, val => { s.p = val; if (val) s.later = false; if (val === "N" || val === "O") s.r = null; touch(); redo(); maybeDone(); }, { label: `${id} presence`, cls: "pseg" }),
      el("span", { class: "sep", "aria-hidden": "true" }),
      seg(RELEVANCE, s.r, val => { s.r = val; touch(); redo(); maybeDone(); }, { label: `${id} relevance`, disabled: !relOn, cls: "rseg" })));
  const tools = el("div", { class: "rtools" });
  h.subs.forEach(([k, lab, full]) => {
    const cur = s.subs[k] || null; const nxt = { null: "N", N: "P", P: "Y", Y: null }[cur];
    tools.append(el("button", { type: "button", class: "sub" + (cur ? " s" + cur : ""), title: `${id}${k} ${full}`, "aria-label": `${id}${k} ${full}: ${cur || "unrated"}`, "data-sub": id + k,
      onclick: () => { if (nxt) s.subs[k] = nxt; else delete s.subs[k]; touch(); redo(); } }, `${k} ${lab}`, el("i", null, cur || "·")));
  });
  tools.append(...[el("span", { class: "grow" }), noteBtn("h" + id, s, redo),
    !s.p ? el("button", { type: "button", class: "ico later" + (s.later ? " on" : ""), "aria-pressed": s.later ? "true" : "false", "aria-label": "Skip / later", onclick: () => { s.later = !s.later; touch(); redo(); } }, "⏭") : null].filter(Boolean));
  row.append(tools);
  if (h.subs.some(([k]) => s.subs[k] === "Y") && s.p && s.p !== "Y") row.append(el("div", { class: "hint" }, "Sub-item Y → overall usually Y"));
  const nb = noteBox("h" + id, s); if (nb) row.append(nb);
  return row;
}
function refresh(sel, make) { $$(sel).forEach(n => n.replaceWith(make())); }

/* ---------- steps ---------- */
const STEPS = [
  { key: "start", title: "V-RISK-10 / HCR-20 v3" },
  ...VRISK.map(v => ({ key: v.id, title: `V${v.n} ${v.name}` })),
  { key: "rem", title: "Remaining HCR" },
  { key: "concl", title: "Judgments" },
  { key: "overview", title: "Overview" },
];
const stepOf = k => STEPS.findIndex(s => s.key === k);
let stepIdx = Math.min(S.step || 0, STEPS.length - 1);
if (!started()) stepIdx = 0;

function go(i, focusId) {
  if (i < 0 || i >= STEPS.length) return;
  if (i > 0 && !started()) { toast("Choose Admission or Discharge"); return; }
  stepIdx = i; S.step = i; touch(); render();
  if (focusId) { const t = document.getElementById("card-" + focusId); if (t) t.scrollIntoView({ block: "center" }); } else window.scrollTo(0, 0);
}

function chrome() {
  const vt = vriskTotal(), hc = hcrCounts();
  $("#progress-bar").style.width = Math.round((vt.scored + vt.dk + hc.rated) / 30 * 100) + "%";
  $("#tb-title").textContent = STEPS[stepIdx].title;
  $("#tb-sub").textContent = started() ? `${SETTING_TXT[S.setting]} · ${examHuman()} · V ${vt.total}/20 · HCR ${hc.rated}/20` : "Not started";
  const lc = $("#later-count"); const n = laterCount(); lc.textContent = n; lc.classList.toggle("zero", n === 0);
  $("#nav-back").disabled = stepIdx === 0;
  const nx = $("#nav-next"); nx.disabled = stepIdx === STEPS.length - 1;
  nx.textContent = stepIdx === STEPS.length - 2 ? "Overview ›" : "Next ›";
  $("#step-pos").textContent = `${stepIdx + 1}/${STEPS.length}`;
  tick();
  const vs = $("#ov-scores"); if (vs) vs.replaceWith(scoreBox());
}
function tick() {
  const b = $("#timer"); if (!b) return;
  b.hidden = !started();
  b.textContent = (S.timer.since ? "⏸ " : S.timer.done ? "■ " : "▶ ") + fmtClock(durationMs());
  b.setAttribute("aria-label", S.timer.since ? "Pause exam timer" : "Resume exam timer");
  const d = $("#ov-duration"); if (d) d.textContent = fmtDuration(durationMs()) + (S.timer.since ? " (running)" : S.timer.done ? " (finished)" : " (paused)");
}
setInterval(tick, 1000);

function render() {
  const m = $("#main"); m.replaceChildren();
  const k = STEPS[stepIdx].key;
  if (k === "start") renderStart(m);
  else if (VR_BY[k]) { m.append(vRow(k)); MAP_BY[k].primary.forEach(h => m.append(hRow(h))); if (!MAP_BY[k].primary.length) m.append(el("p", { class: "tiny" }, "No paired HCR item (informs C3a, C2).")); }
  else if (k === "rem") { m.append(el("div", { class: "grouphead" }, el("span", { class: "badge hcr" }, "HCR-20 V3"), " unpaired items")); UNMAPPED.forEach(h => m.append(hRow(h))); }
  else if (k === "concl") renderConcl(m);
  else if (k === "overview") renderOverview(m);
  chrome();
}

function renderStart(m) {
  m.append(el("div", { class: "brand", id: "brand" }, el("img", { src: "icon-192.png", alt: "", class: "brand-ico" }),
    el("div", { class: "brand-txt" }, el("h1", { class: "brand-name", id: "app-title" }, el("span", { class: "bn-l1" }, el("span", { class: "bn-vr" }, "V-RISK-10"), el("span", { class: "bn-sep" }, " / ")), el("span", { class: "bn-hcr" }, "HCR-20 v3")),
      el("div", { class: "brand-bar", "aria-hidden": "true" }), el("div", { class: "brand-sub" }, "Inpatient violence risk interview"))));
  m.append(el("div", { class: "privacy" }, "🔒 ", el("b", null, "No data leaves this device."), " One exam at a time; autosaved locally."));
  if (!started()) {
    m.append(el("h1", null, "Start exam"), el("p", { class: "tiny" }, "Inpatient. Timer starts on tap."),
      el("div", { class: "bigchoice" },
        ...["admission", "discharge"].map(k => el("button", { type: "button", class: "btn primary big", id: "start-" + k, onclick: () => {
          S = Object.assign(blank(), { setting: k, examAt: localISO(), timer: { accum: 0, since: Date.now(), done: false } }); persist(); go(1); } }, SETTING_TXT[k]))));
  } else {
    const at = el("input", { type: "datetime-local", id: "exam-at", value: S.examAt });
    at.addEventListener("change", () => { if (at.value) { S.examAt = at.value; touch(); chrome(); } });
    m.append(el("h1", null, "Exam"),
      el("div", { class: "kvrow" }, el("span", null, "Setting"), seg([{ v: "admission", label: "Admission" }, { v: "discharge", label: "Discharge" }], S.setting, v => { if (v) { S.setting = v; touch(); render(); } }, { label: "Setting", cls: "wide" })),
      el("label", { class: "kvrow" }, el("span", null, "Exam start"), at),
      el("div", { class: "kvrow" }, el("span", null, "Duration"), el("span", { id: "ov-duration" }, "")),
      el("button", { type: "button", class: "btn primary block", onclick: () => go(1) }, "Continue ›"),
      newExamBtn());
  }
  if (localStorage.getItem(LEGACY)) m.append(el("div", { class: "notice" }, "Older v1 cases are still stored on this device. ",
    el("button", { type: "button", class: "tool danger", id: "erase-legacy", onclick: () => { if (confirm("Erase all v1 cases stored on this device?")) { localStorage.removeItem(LEGACY); toast("v1 cases erased"); render(); } } }, "Erase v1 data")));
  m.append(el("details", { class: "about" }, el("summary", null, "About & copyright"),
    el("p", null, "V-RISK-10 © SIFER/Oslo University Hospital (0/1/2/?, total 0–20). HCR-20 V3 © Douglas, Hart, Webster & Belfrage 2013 — structured professional judgment, no cut-off. Exports: V-RISK-10 form (official checklist text, free non-commercial use per SIFER; admin section adapted) and an HCR-20 V3 summary sheet styled after the published rating sheet (not the official form; short titles only). Cues are original. Rate per your licensed manual. Pairings are an interview aid, not part of either instrument. R items: institutional context."),
    el("p", null, "v" + APP_VERSION + " · offline · no network")));
}
function newExamBtn() {
  return el("button", { type: "button", class: "btn danger block", id: "btn-new-exam", onclick: () => {
    if (!confirm("Start a new exam? This permanently wipes the current exam from this device.")) return;
    S = blank(); localStorage.removeItem(KEY); openNotes.clear(); stepIdx = 0; toast("Exam wiped"); render(); window.scrollTo(0, 0); } }, "New exam");
}

function renderConcl(m) {
  const f = S.final, j = S.vjudge;
  const line = (lab, node) => el("div", { class: "kvrow" }, el("span", null, lab), node);
  const set = (o, k) => v => { o[k] = v; touch(); render(); };
  m.append(el("div", { class: "grouphead" }, el("span", { class: "badge vr" }, "V-RISK-10"), " ", el("b", { id: "concl-vtotal" }, `${vriskTotal().total}/20`)),
    line("Risk", seg(LMH, j.risk, set(j, "risk"), { label: "V-RISK-10 risk", cls: "wide" })),
    line("Next step", seg(VR_REC, j.rec, set(j, "rec"), { label: "V-RISK-10 next step", cls: "wide small" })),
    el("div", { class: "grouphead" }, el("span", { class: "badge hcr" }, "HCR-20 V3"), " summary"),
    line("Case priority", seg(LMH, f.cp, set(f, "cp"), { label: "Case prioritization", cls: "wide" })),
    line("Serious harm", seg(LMH, f.sph, set(f, "sph"), { label: "Serious physical harm", cls: "wide" })),
    line("Imminent", seg(LMH, f.iv, set(f, "iv"), { label: "Imminent violence", cls: "wide" })));
  const t = el("textarea", { rows: 2, maxlength: 1500, id: "f-formulation", placeholder: "Formulation (optional)", "aria-label": "Formulation (optional)" }); t.value = f.formulation || "";
  t.addEventListener("input", () => { f.formulation = t.value; touch(); });
  m.append(t);
}

/* ---------- overview ---------- */
function scoreBox() {
  const vt = vriskTotal(), hc = hcrCounts();
  return el("div", { class: "scores", id: "ov-scores" },
    el("div", { class: "score vr" }, el("small", null, "V-RISK-10"), el("b", { id: "ov-vtotal" }, `${vt.total}/20`), el("small", null, `${vt.scored} scored${vt.dk ? ` · ${vt.dk} ?` : ""}${vt.unrated ? ` · ${vt.unrated} open` : ""}`)),
    el("div", { class: "score hcr" }, el("small", null, "HCR-20 V3"), el("b", { id: "ov-hrated" }, `${hc.rated}/20`), el("small", null, `rated${hc.later ? ` · ${hc.later} skipped` : ""}${hc.pending ? ` · ${hc.pending} open` : ""}`)));
}
function cell(id) {
  const isV = !!VR_BY[id]; const st = isV ? vStatus(id) : hStatus(id);
  let val = "—";
  if (isV && vRated(id)) val = S.v[id].score === "dk" ? "?" : String(S.v[id].score);
  if (!isV && hRated(id)) val = S.h[id].p === "O" ? "O" : S.h[id].p + (S.h[id].r ? "·" + S.h[id].r : "");
  if (st === "later") val = "skip";
  return el("button", { type: "button", class: `cell ${isV ? "vr" : "hcr"} ${st}`, "data-cell": id, "aria-label": `${id} ${st}: ${val}`, onclick: () => editItem(id) },
    el("span", { class: "c-id" }, isV ? "V" + VR_BY[id].n : id), el("span", { class: "c-val" }, val));
}
function renderOverview(m) {
  const j = S.vjudge, f = S.final;
  m.append(el("div", { class: "ovhead" },
    el("div", null, el("b", null, SETTING_TXT[S.setting] || "—"), " · ", examHuman()),
    el("div", null, "Duration ", el("b", { id: "ov-duration" }, "")),
    el("button", { type: "button", class: "tool", id: "btn-finish", onclick: () => { if (S.timer.done) { runTimer(); } else { pauseTimer(); S.timer.done = true; touch(); } render(); } }, S.timer.done ? "Resume timer" : "Finish timer")));
  m.append(scoreBox());
  m.append(el("div", { class: "gridlab" }, el("span", { class: "badge vr" }, "V-RISK-10")), el("div", { class: "grid g5" }, VRISK.map(v => cell(v.id))));
  ["H", "C", "R"].forEach(sc => m.append(el("div", { class: "gridlab" }, el("span", { class: "badge hcr" }, sc), " ", SCALE_NAME[sc]), el("div", { class: "grid g5" }, HCR.filter(h => h.scale === sc).map(h => cell(h.id)))));
  const L = { L: "Low", M: "Mod", H: "High" }; const rec = (VR_REC.find(o => o.v === j.rec) || {}).label;
  const missing = [!j.risk && "V-RISK judgment", !j.rec && "next step", !f.cp && "case priority", !f.sph && "serious harm", !f.iv && "imminent"].filter(Boolean);
  m.append(el("button", { type: "button", class: "judgline" + (missing.length ? " pending" : " done"), id: "ov-judg", onclick: () => go(stepOf("concl")) },
    `V-RISK: ${L[j.risk] || "—"} · ${rec || "—"} | CP ${L[f.cp] || "—"} · SPH ${L[f.sph] || "—"} · IV ${L[f.iv] || "—"}`,
    missing.length ? el("small", null, " — missing: " + missing.join(", ")) : null));
  m.append(el("p", { class: "legend" }, "Tap any cell to fill or change it. Grey = open · amber = skipped."));
  m.append(el("button", { type: "button", class: "btn primary block big", id: "btn-export", onclick: () => window.VRExport.open() }, "📄 Save / share forms (PDF)"),
    el("p", { class: "tiny center" }, "V-RISK-10 form + HCR-20 V3 summary sheet"), newExamBtn());
}
function editItem(id) {
  const body = el("div", { class: "editwrap" });
  const done = () => { setTimeout(() => { closeSheet(); render(); }, 250); };
  body.append(VR_BY[id] ? vRow(id, done) : hRow(id, done));
  body.append(el("button", { type: "button", class: "btn block", onclick: () => { closeSheet(); render(); } }, "Done"));
  openSheet(VR_BY[id] ? `V${VR_BY[id].n} ${VR_BY[id].name}` : `${id} ${HCR_BY[id].title}`, body);
}

/* ---------- report rows (shared with PDF) ---------- */
const VR_TXT = s => s === 0 ? "0 No" : s === 1 ? "1 Maybe/mod" : s === 2 ? "2 Yes" : s === "dk" ? "? Don't know" : "Not scored";
const LMH_TXT = { L: "Low", M: "Moderate", H: "High" };
function reportModel() {
  const vt = vriskTotal(), hc = hcrCounts();
  return {
    setting: SETTING_TXT[S.setting] || "-", exam: examHuman(), duration: fmtDuration(durationMs()), vt, hc,
    vrows: VRISK.map(v => { const s = S.v[v.id] || {}; return { n: v.n, name: v.name, rating: vLater(v.id) ? "Skipped" : VR_TXT(s.score), note: s.note || "" }; }),
    hrows: HCR.map(h => { const s = S.h[h.id] || {}; const st = hStatus(h.id);
      return { id: h.id, scale: h.scale, title: h.full, pres: st === "done" ? (s.p === "O" ? "Omit" : s.p) : st === "later" ? "Skipped" : "Pending",
        subs: h.subs.filter(([k]) => s.subs && s.subs[k]).map(([k]) => `${k}:${s.subs[k]}`).join(" "), rel: s.r ? LMH_TXT[s.r] : "", note: s.note || "" }; }),
    judg: { risk: LMH_TXT[S.vjudge.risk] || "Not recorded", rec: (VR_REC.find(o => o.v === S.vjudge.rec) || {}).label || "Not recorded",
      cp: LMH_TXT[S.final.cp] || "Not recorded", sph: LMH_TXT[S.final.sph] || "Not recorded", iv: LMH_TXT[S.final.iv] || "Not recorded" },
    formulation: S.final.formulation || "",
  };
}
function formModel() {
  const r = reportModel();
  r.settingKey = S.setting; r.stamp = examStamp();
  r.vrows = VRISK.map((v, i) => Object.assign(r.vrows[i], { score: vRated(v.id) ? S.v[v.id].score : null, later: vLater(v.id) }));
  r.hrows = HCR.map((h, i) => { const s = S.h[h.id] || {}; const st = hStatus(h.id);
    return Object.assign(r.hrows[i], { short: h.title, pKey: st === "done" ? s.p : null, rKey: st === "done" ? s.r || null : null, statusKey: st,
      subsList: h.subs.map(([k, glance]) => [k, glance, (s.subs || {})[k] || null]) }); });
  r.vjudgeKey = { risk: S.vjudge.risk || null, rec: S.vjudge.rec || null };
  r.finalKey = { cp: S.final.cp || null, sph: S.final.sph || null, iv: S.final.iv || null };
  return r;
}

/* ---------- sheet ---------- */
function openSheet(title, body) { $("#sheet-title").textContent = title; $("#sheet-body").replaceChildren(body); $("#sheet").hidden = false; document.body.classList.add("sheet-open"); }
function closeSheet() { $("#sheet").hidden = true; document.body.classList.remove("sheet-open"); if (STEPS[stepIdx].key === "overview") render(); }
$$("#sheet [data-close]").forEach(b => b.addEventListener("click", closeSheet));
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });

/* ---------- wiring ---------- */
$("#nav-back").addEventListener("click", () => go(stepIdx - 1));
$("#nav-next").addEventListener("click", () => go(stepIdx + 1));
$("#nav-overview").addEventListener("click", () => go(stepOf("overview")));
$("#nav-later").addEventListener("click", () => go(stepOf("overview")));
$("#timer").addEventListener("click", () => { if (S.timer.since) pauseTimer(); else runTimer(); tick(); });
render();
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
window.__app = { get S() { return S; }, vriskTotal, hcrCounts, hStatus, el, toast, openSheet, closeSheet, flush, reportModel, formModel, examStamp, durationMs, fmtDuration, SETTING_TXT, APP_VERSION, STEPS };
})();
