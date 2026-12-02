/* Form-style PDF builders (jsPDF, bundled locally). Generated entirely on-device.
 *
 * V-RISK-10: SIFER states the checklist is free to download and use (non-commercial, no charge);
 *   layout may be adapted (e.g. for electronic records) but the checklist text may not be changed,
 *   except the administrative part. So the item and instruction text below is reproduced verbatim
 *   from the official English form (v28.04.2008-17.08.2024); only the administrative header is
 *   adapted (no patient identifiers), and a score column + total box are added by the app.
 * HCR-20 V3: general layout only (H/C/R grid with presence/relevance columns and summary risk
 *   ratings), styled after the published rating sheet (© 2013 MHLPI, SFU; CC BY-NC-ND 3.0).
 *   Not a facsimile: own title/wording, short item titles only, no manual text or logos.
 */
(() => {
"use strict";
const VR_TEXT = [
  ["1. Previous and/or current violence", "Severe violence refers to physical attack (including with various weapons) towards another individual with intent to inflict severe physical harm. YES: The individual in question must have committed at least 3 moderately violent aggressive acts or 1 severe violent act. Moderate or less severe aggressive acts such as kicks, blows and shoving that does not cause severe harm to the victim is rated Perhaps/moderate."],
  ["2. Previous and /or current threats (verbal/physical)", "Verbal: Statements, yelling and the like, that involve threat of inflicting other individuals physical harm. Physical: Movements and gestures that warn physical attack."],
  ["3. Previous and/or current substance abuse", "The patient has a history of abusing alcohol, medication and/or other substances (e.g. amphetamine, heroin, cannabis). Abuse of solvents or glue should be included. To rate YES, the patient must have and/or have had extensive abuse/dependence, with reduced occupational or educational functioning, reduced health and/or reduced participation in leisure activities."],
  ["4. Previous and/or current severe mental illness", "NB: Whether the patient has or has had a psychotic disorder (e.g. schizophrenia, delusional disorder, psychotic affective disorder). See item 5 to rate personality disorders."],
  ["5. Personality disorder", "Of interest here are eccentric (schizoid, paranoid) and impulsive, uninhibited (emotionally unstable, antisocial) types."],
  ["6. Shows lack of insight into illness and/or behaviour", "This refers to the degree to which the patient lacks insight in his/her mental illness, with regard to for instance need of medication, social consequences or behaviour related to illness or personality disorder."],
  ["7. Suspicion", "The patient expresses suspicion towards other individuals either verbally or nonverbally. The person in question appears to be \u201Con guard\u201D towards the environment."],
  ["8. Shows lack of empathy", "The patient appears emotionally cold and without sensitivity towards others\u2019 thoughts or emotional situation."],
  ["9. Unrealistic planning", "This assesses to which degree the patient him/herself has unrealistic plans for the future (inside or outside the inpatient unit). Is for instance the patient him/herself realistic with regard to what he/she can expect of support from family and of professional and social network. It is important to assess whether the patient is cooperative and motivated with regard to following plans."],
  ["10. Future stress-situations", "This evaluates the possibility that the patient may be exposed to stress and stressful situations in the future and his/her ability to cope with stress. For example (in and outside inpatient unit): reduced ability to tolerate boundaries, physical proximity to possible victims of violence, substance use, homelessness, spending time in violent environment/association with violent environment, easy access to weapons etc."],
];
const VR_COPY = "V-RISK-10 \u00A9 Version 28.04.2008-17.08.2024. Regional Research and Education Centre for Security, Prisons and Forensic Psychiatry, Oslo University Hospital, South-Eastern Norway Regional Health Authority";
const ASCII = { "→": "->", "–": "-", "—": "-", "·": "|", "≥": ">=", "≤": "<=", "✓": "", "…": "..." };
const T = s => String(s ?? "").replace(/[→–—·≥≤✓…]/g, c => ASCII[c]).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?");

function box(doc, x, y, s, checked) {
  doc.setLineWidth(0.7); doc.rect(x, y, s, s);
  if (checked) { doc.setLineWidth(1.2); doc.line(x + 1.8, y + 1.8, x + s - 1.8, y + s - 1.8); doc.line(x + s - 1.8, y + 1.8, x + 1.8, y + s - 1.8); doc.setLineWidth(0.7); }
}

/* ===================== V-RISK-10 ===================== */
function vrisk(m) {
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const W = 612, L = 44, R = W - 44, CW = R - L;
  doc.setProperties({ title: T(`V-RISK-10 - ${m.setting} - ${m.stamp}`), creator: "Risk Interview (on-device)" });
  const footer = (pg, of) => { doc.setFont("times", "italic"); doc.setFontSize(7.5); doc.setTextColor(60);
    doc.text(doc.splitTextToSize(T(VR_COPY), CW - 70), L, 752); doc.setFont("times", "normal"); doc.text(`Page ${pg} of ${of}`, R, 762, { align: "right" });
    doc.setFontSize(6.5); doc.text(T("App-generated record: administrative section adapted (no patient identifiers); score column and total added. Checklist text unchanged."), L, 776); doc.setTextColor(0); };
  // header row
  let y = 40; doc.setLineWidth(1);
  doc.rect(L, y, 150, 46); doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.text("V-RISK-10", L + 75, y + 30, { align: "center" });
  doc.rect(L + 150, y, 230, 46); doc.setFont("times", "normal"); doc.setFontSize(15); doc.text(["Violence risk", "checklist - 10"], L + 175, y + 19);
  doc.rect(L + 380, y, CW - 380, 46); doc.setFontSize(11);
  [["Inpatient", true], ["Admission", m.settingKey === "admission"], ["Discharge", m.settingKey === "discharge"]].forEach(([t, on], i) => {
    doc.text(t, L + 388, y + 13 + i * 13); box(doc, R - 18, y + 5 + i * 13, 8, on); });
  y += 46;
  // administrative rows (adapted)
  doc.setLineWidth(0.7); doc.setFontSize(11);
  const adm = (h, cells) => { let x = L; cells.forEach(([w, lab, val]) => { doc.rect(x, y, w, h); doc.setFont("times", "normal"); doc.text(lab, x + 5, y + 14);
    if (val) { doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.text(T(val), x + 5 + doc.getTextWidth(lab) + 30, y + 14); doc.setFontSize(11); } x += w; }); y += h; };
  y += 8;
  adm(22, [[CW / 2, "Exam date/time:", m.exam], [CW / 2, "Exam duration:", m.duration]]);
  adm(22, [[CW / 2, "Signed in by:", ""], [CW / 2, "Date:", ""]]);
  // scoring instruction
  y += 14; doc.setFont("times", "italic"); doc.setFontSize(9); doc.setTextColor(40, 60, 140); doc.text("Scoring instruction:", L, y); doc.setTextColor(0);
  y += 12; doc.setFont("times", "normal"); doc.setFontSize(10);
  const instr = "The rater collects information about each of the ten risk factors on the V-RISK-10 checklist. Under each item we have described some examples of important scoring information. Put a check in the box to indicate the degree of likelihood that the risk factor applies to the patient in question:";
  const il = doc.splitTextToSize(instr, CW - 20); doc.text(il, L + 18, y); y += il.length * 11.5 + 2;
  [["No:", "Does not apply to this patient"], ["Maybe/moderate:", "Maybe applies/present to a moderately severe degree"], ["Yes:", "Definitely applies to a severe degree"], ["Do not know:", "Too little information to answer"]].forEach(([a, b], i) => {
    doc.rect(L + 30, y - 6, 3.5, 6, "F"); doc.setFont("times", "bold"); doc.text(a, L + 42, y); doc.setFont("times", "normal"); doc.text(b, L + 130, y);
    if (i === 3) doc.text("(circle the scores)", L + 345, y); y += 12; });
  // item table
  const cols = { desc: 334, no: 32, may: 52, yes: 32, dk: 44 }; const SC = CW - (cols.desc + cols.no + cols.may + cols.yes + cols.dk);
  const optX = [L + cols.desc, L + cols.desc + cols.no, L + cols.desc + cols.no + cols.may, L + cols.desc + cols.no + cols.may + cols.yes];
  const optW = [cols.no, cols.may, cols.yes, cols.dk]; const optLab = [["No"], ["Maybe/", "moderate"], ["Yes"], ["Do not", "know"]];
  const scoreX = R - SC;
  const itemRow = (i) => {
    const [title, desc] = VR_TEXT[i]; const v = m.vrows[i];
    doc.setFont("times", "italic"); doc.setFontSize(10.5); const dl = doc.splitTextToSize(T(desc), cols.desc - 10);
    const noteL = v.note ? doc.splitTextToSize(T("Note: " + v.note), cols.desc - 10) : [];
    const h = 18 + dl.length * 11.6 + noteL.length * 10 + 8;
    doc.setLineWidth(0.7); doc.rect(L, y, CW, h); doc.line(scoreX, y, scoreX, y + h);
    doc.setFont("times", "bold"); doc.setFontSize(11); doc.text(T(title), L + 5, y + 13);
    doc.setFont("times", "italic"); doc.setFontSize(10.5); doc.text(dl, L + 5, y + 26);
    if (noteL.length) { doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(30, 60, 110); doc.text(noteL, L + 5, y + 26 + dl.length * 11.6); doc.setTextColor(0); }
    const sel = v.score === 0 ? 0 : v.score === 1 ? 1 : v.score === 2 ? 2 : v.score === "dk" ? 3 : -1;
    const cy = y + h / 2;
    optLab.forEach((lab, k) => { const cx = optX[k] + optW[k] / 2; doc.setFont("times", "bold"); doc.setFontSize(9.5);
      doc.text(lab, cx, cy - (lab.length - 1) * 5 + 3, { align: "center" });
      if (k === sel) { doc.setLineWidth(1.3); doc.setDrawColor(20, 40, 120); doc.ellipse(cx, cy, Math.max(optW[k] / 2 - 1, Math.max(...lab.map(t => doc.getTextWidth(t))) / 2 + 5), lab.length > 1 ? 15 : 10); doc.setDrawColor(0); doc.setLineWidth(0.7); } });
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text(sel >= 0 && sel < 3 ? String(sel) : sel === 3 ? "?" : "-", scoreX + SC / 2, cy + 4, { align: "center" });
    y += h;
  };
  const tableHead = () => { doc.setFont("helvetica", "bold"); doc.setFontSize(7); doc.text("Score", scoreX + SC / 2, y - 3, { align: "center" }); };
  y += 8; tableHead(); doc.setLineWidth(1.4); doc.line(L, y, R, y); for (let i = 0; i < 4; i++) itemRow(i);
  // page 2
  doc.addPage(); y = 40; tableHead(); doc.setLineWidth(1.4); doc.line(L, y, R, y);
  for (let i = 4; i < 10; i++) itemRow(i);
  // total box (app addition)
  y += 6; doc.setLineWidth(1.2); doc.rect(scoreX - 150, y, 150 + SC, 26);
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.text("Total score (0-20)", scoreX - 142, y + 17);
  doc.setFontSize(15); doc.text(`${m.vt.total}`, scoreX + SC / 2, y + 18, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.text(T(`${m.vt.scored} scored | ${m.vt.dk} do not know | ${m.vt.unrated} not scored`), L, y + 17);
  y += 40;
  doc.setFont("times", "italic"); doc.setFontSize(9); doc.setTextColor(40, 60, 140); doc.text("Overall clinical evaluation", L, y); doc.setTextColor(0);
  y += 14; doc.setFont("times", "normal"); doc.setFontSize(11);
  doc.text("\u00B7 Based on clinical judgement, other available information and the checklist:", L + 10, y); y += 14;
  doc.text("\u00B7 How great do you think the violence risk is for this patient?", L + 10, y); doc.setFont("times", "italic"); doc.text("(Put a check in one of the boxes)", L + 330, y); y += 8;
  const third = CW / 3; doc.setLineWidth(1);
  ["LOW", "MODERATE", "HIGH"].forEach((t, i) => { const x = L + i * third; doc.rect(x, y, third, 22); doc.setFont("times", "bold"); doc.setFontSize(12);
    doc.text(t, x + third / 2, y + 15, { align: "center" }); if (m.vjudgeKey.risk === ["L", "M", "H"][i]) { doc.setLineWidth(1.3); doc.setDrawColor(20, 40, 120); doc.ellipse(x + third / 2, y + 11, third / 2 - 8, 9); doc.setDrawColor(0); doc.setLineWidth(1); } });
  y += 40; doc.setFont("times", "normal"); doc.setFontSize(11); doc.text("Suggestions following overall clinical evaluation:", L + 30, y); doc.setFont("times", "italic"); doc.text("(Put a check in one of the boxes)", L + 260, y);
  y += 8; doc.setFont("times", "normal");
  const sug = [["none", "No risk assessment", L + 10, 170], ["detailed", "More detailed risk assessment", L + 180, 250], ["preventive", "Implementation of preventive measures", L + 110, 250]];
  sug.forEach(([k, t, x, w], i) => { const yy = y + (i === 2 ? 22 : 0); doc.rect(x, yy, w, 22); doc.setFontSize(i === 2 ? 12.5 : 11); doc.text(t, x + w / 2, yy + 15, { align: "center" });
    if (m.vjudgeKey.rec === k) { doc.setLineWidth(1.3); doc.setDrawColor(20, 40, 120); doc.ellipse(x + w / 2, yy + 11, w / 2 - 6, 9); doc.setDrawColor(0); doc.setLineWidth(1); } });
  y += 64; doc.setFont("times", "bold"); doc.setFontSize(12.5);
  doc.text(doc.splitTextToSize("Justifications/reasons/arguments should be detailed in journal and/or discharge summary", CW), L, y); y += 16;
  // examiner notes / signature (app addition)
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
  const notes = m.vrows.filter(v => v.note).map(v => `${v.n}. ${v.note}`); if (m.formulation) notes.push("Formulation: " + m.formulation);
  const nl = notes.length ? doc.splitTextToSize(T(notes.join("\n")), CW - 10) : [];
  const nh = Math.max(44, nl.length * 10 + 18);
  if (y + nh + 30 > 740) { doc.addPage(); y = 40; }
  doc.setLineWidth(0.7); doc.rect(L, y, CW, nh);
  doc.setFont("helvetica", "bold"); doc.text("Examiner notes", L + 5, y + 11);
  doc.setFont("helvetica", "normal"); if (nl.length) doc.text(nl, L + 5, y + 23);
  y += nh + 22; doc.setFont("times", "normal"); doc.setFontSize(11);
  doc.text("Signature: ______________________________", L, y); doc.text("Date: ________________", L + 330, y);
  const np = doc.getNumberOfPages(); for (let pg = 1; pg <= np; pg++) { doc.setPage(pg); footer(pg, np); }
  return doc.output("blob");
}

/* ===================== HCR-20 V3 (layout styled after the published rating sheet) ===================== */
function hcr(m) {
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const W = 612, L = 36, R = W - 36, CW = R - L;
  doc.setProperties({ title: T(`HCR-20 V3 - ${m.setting} - ${m.stamp}`), creator: "Risk Interview (on-device)" });
  let y = 38;
  doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text("HCR-20 V3 Summary Ratings", L, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(70); doc.text("Instrument: Douglas, Hart, Webster & Belfrage (2013). Structured professional judgment - no numeric cut-off.", L, y + 12); doc.setTextColor(0);
  y += 20;
  // admin block
  doc.setLineWidth(0.6); doc.setFontSize(9);
  const cell = (x, w, h, lab, val) => { doc.rect(x, y, w, h); doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.text(lab, x + 4, y + 11); const lw = doc.getTextWidth(lab); doc.setFont("helvetica", "normal"); if (val) doc.text(T(val), x + 10 + lw, y + 11); };
  cell(L, CW * 0.34, 16, "Setting", `Inpatient - ${m.setting}`); cell(L + CW * 0.34, CW * 0.36, 16, "Exam date/time", m.exam); cell(L + CW * 0.7, CW * 0.3, 16, "Duration", m.duration); y += 16;
  cell(L, CW, 16, "Nature/purpose of evaluation", `Inpatient ${m.setting.toLowerCase()} violence risk assessment`); y += 22;
  // grid
  const C = { code: 30, item: 168, p: 22, r: 22, sub: 0 }; // presence N P Y Omit (4), relevance L M H (3)
  const xP = L + C.code + C.item, xR = xP + 4 * C.p + 6, xN = xR + 3 * C.r + 6, NW = R - xN;
  const headH = 24;
  doc.setFillColor(236, 239, 242); doc.rect(L, y, CW, headH, "FD");
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.text("HCR-20 V3 item", L + 4, y + 15);
  doc.setFontSize(7.5); doc.text("Presence", xP + 2 * C.p, y + 9, { align: "center" }); doc.text("Relevance", xR + 1.5 * C.r, y + 9, { align: "center" }); doc.text("Sub-items / notes", xN + 4, y + 15);
  ["N", "P", "Y", "Omit"].forEach((t, i) => doc.text(t, xP + i * C.p + C.p / 2, y + 20, { align: "center" }));
  ["L", "M", "H"].forEach((t, i) => doc.text(t, xR + i * C.r + C.r / 2, y + 20, { align: "center" }));
  y += headH;
  const scaleHead = (txt, right) => { doc.setFillColor(214, 232, 221); doc.rect(L, y, CW, 15, "FD"); doc.setFont("helvetica", "bold"); doc.setFontSize(8.8); doc.text(txt, L + 4, y + 10.5);
    if (right === "Context") { doc.setFont("helvetica", "normal"); doc.text("Context:", R - 104, y + 10.5); box(doc, R - 64, y + 4, 7, true); doc.text("In", R - 54, y + 10.5); box(doc, R - 36, y + 4, 7, false); doc.text("Out", R - 26, y + 10.5); }
    else if (right) { doc.setFont("helvetica", "normal"); doc.text(right, R - 4, y + 10.5, { align: "right" }); } y += 15; };
  const row = (code, title, pres, rel, side, opts = {}) => {
    doc.setFontSize(opts.sub ? 7.5 : 8.6); const sl = side ? T(side).split("\n").flatMap(t => doc.splitTextToSize(t, NW - 6)) : [];
    const h = Math.max(15, sl.length * 8.6 + 5);
    doc.setLineWidth(0.4); doc.setDrawColor(150); doc.rect(L, y, CW, h); doc.line(xP, y, xP, y + h); doc.line(xR - 3, y, xR - 3, y + h); doc.line(xN - 3, y, xN - 3, y + h); doc.setDrawColor(0);
    doc.setFont("helvetica", opts.sub ? "normal" : "bold"); doc.text(code, L + (opts.sub ? 12 : 4), y + (opts.sub ? 8 : 10));
    doc.setFont("helvetica", "normal"); doc.text(T(title), L + C.code + (opts.sub ? 6 : 0), y + (opts.sub ? 8 : 10));
    const bs = opts.sub ? 6.5 : 7.5, by = y + (h - bs) / 2;
    ["N", "P", "Y", "O"].forEach((k, i) => box(doc, xP + i * C.p + (C.p - bs) / 2, by, bs, pres === k));
    if (!opts.sub) ["L", "M", "H"].forEach((k, i) => box(doc, xR + i * C.r + (C.r - bs) / 2, by, bs, rel === k));
    if (sl.length) { doc.setFontSize(7.5); doc.setTextColor(40); doc.text(sl, xN + 1, y + 8.5); doc.setTextColor(0); }
    y += h;
  };
  const SCN = { H: ["Historical scale (history of problems with...)", ""], C: ["Clinical scale (recent problems with...)", "Rating period: ________"], R: ["Risk management scale (future problems with...)", "Context"] };
  ["H", "C", "R"].forEach(sc => {
    scaleHead(...SCN[sc]);
    m.hrows.filter(h => h.scale === sc).forEach(h => {
      const status = h.statusKey === "later" ? "Skipped - not rated" : h.statusKey === "pending" ? "Not rated" : "";
      const subTxt = h.subsList.length ? h.subsList.map(([k, label, val]) => `${k} ${label}: ${val || "-"}`).join("   ") : "";
      row(h.id + ".", h.short, h.pKey, h.rKey, [subTxt, status, h.note].filter(Boolean).join("\n"));
    });
    row("OC-" + sc, "Other considerations", null, null, "", {});
  });
  // summary risk ratings
  y += 10; const third = CW / 4; doc.setLineWidth(0.7);
  doc.setFillColor(236, 239, 242);
  [["Future violence / case prioritization", m.finalKey.cp], ["Serious physical harm", m.finalKey.sph], ["Imminent violence", m.finalKey.iv]].forEach(([t, v], i) => {
    const x = L + i * third; doc.setFillColor(236, 239, 242); doc.rect(x, y, third, 16, "FD"); doc.rect(x, y + 16, third, 18);
    doc.setFont("helvetica", "bold"); doc.setFontSize(7.6); doc.text(t, x + third / 2, y + 11, { align: "center" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8);
    ["Low", "Moderate", "High"].forEach((lab, k) => { const bx = x + [8, 42, 98][k]; box(doc, bx, y + 21.5, 7, v === ["L", "M", "H"][k]); doc.text(lab, bx + 10, y + 28); });
  });
  const x4 = L + 3 * third; doc.setFillColor(236, 239, 242); doc.rect(x4, y, third, 16, "FD"); doc.rect(x4, y + 16, third, 18); doc.setFont("helvetica", "bold"); doc.setFontSize(7.6);
  doc.text("Recommended reassessment", x4 + third / 2, y + 11, { align: "center" }); doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.text("Date: ______________", x4 + 8, y + 28);
  y += 40;
  // formulation
  const fl = m.formulation ? doc.splitTextToSize(T(m.formulation), CW - 10) : [];
  const fh = Math.max(34, fl.length * 9.5 + 18);
  if (y + fh + 60 > 770) { doc.addPage(); y = 40; }
  doc.rect(L, y, CW, fh); doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.text("Formulation / scenarios / management (summary)", L + 4, y + 11);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); if (fl.length) doc.text(fl, L + 5, y + 23);
  y += fh;
  cell(L, CW * 0.4, 20, "Evaluator", ""); cell(L + CW * 0.4, CW * 0.35, 20, "Signature", ""); cell(L + CW * 0.75, CW * 0.25, 20, "Date", ""); y += 26;
  doc.setFontSize(6.6); doc.setTextColor(80);
  doc.text(doc.splitTextToSize(T(`HCR-20 V3 ${m.hc.rated}/20 items rated (${m.hc.later} skipped, ${m.hc.pending} not rated). Layout styled after the published HCR-20 V3 rating sheet (\u00A9 2013 Mental Health, Law, and Policy Institute, Simon Fraser University); this is not the official form. Short item titles only; ratings per the user's licensed HCR-20 V3 manual. Structured professional judgment - summary ratings are not derived from a score. Generated on-device by Risk Interview; no patient identifiers recorded.`), CW), L, Math.min(y + 4, 770));
  return doc.output("blob");
}
window.VRForms = { vrisk, hcr };
})();
