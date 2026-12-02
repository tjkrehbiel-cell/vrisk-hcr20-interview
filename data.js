/* V-RISK-10 → HCR-20 V3 inpatient exam tool — item data (v2: glance cues only).
 *
 * COPYRIGHT: HCR-20 V3 © Douglas, Hart, Webster & Belfrage (2013), SFU. V-RISK-10 © SIFER / Oslo
 * University Hospital. Only short item / sub-item titles are used (as published in Douglas et al.
 * 2014 Table 1 and the SFU annotated bibliography; the official V-RISK-10 checklist). Cues are
 * original 3–8 word reminders of what each rating hinges on — not manual definitions, indicators,
 * or coding rules. Ratings follow the examiner's licensed manual / official form.
 *
 * SOURCES: V-RISK-10 English checklist v28.04.2008–17.08.2024 (SIFER); Hartvig et al. 2011 Eur
 * Psychiatry 26:92-99; Roaldset, Hartvig & Bjørkly 2011 Psychiatry Res 187:203-209;
 * Douglas, Hart, Groscup & Litwack 2014 Table 1; SFU HCR-20 V3 annotated bibliography v13 Table 1.
 *
 * Published HCR-20 V3 sub-items: H1 a-c, H2 a-c, H3 a-b, H6 a-c, H7 a-b, H8 a-b, C1 a-c, C3 a-c,
 * C4 a-c, C5 a-b, R4 a-b. H4, H5, H9, H10, C2, R1, R2, R3, R5 have no sub-items.
 */
const VR_OPTIONS = [
  { v: 0, label: "0", long: "No" }, { v: 1, label: "1", long: "Maybe / moderate" },
  { v: 2, label: "2", long: "Yes" }, { v: "dk", label: "?", long: "Don't know" },
];

const VRISK = [
  { id: "V1", n: 1, name: "Violence", cue: "Physical violence, past or now; severity?" },
  { id: "V2", n: 2, name: "Threats", cue: "Threats: verbal/physical, past or now?" },
  { id: "V3", n: 3, name: "Substance abuse", cue: "Abuse/dependence, past or now; impairment?" },
  { id: "V4", n: 4, name: "Severe mental illness", cue: "Psychotic illness, past or now?" },
  { id: "V5", n: 5, name: "Personality disorder", cue: "Eccentric or impulsive/antisocial PD?" },
  { id: "V6", n: 6, name: "Lack of insight", cue: "Into illness, meds, own behaviour?" },
  { id: "V7", n: 7, name: "Suspicion", cue: "Suspicious, on guard toward others?" },
  { id: "V8", n: 8, name: "Lack of empathy", cue: "Cold, indifferent to others' feelings?" },
  { id: "V9", n: 9, name: "Unrealistic planning", cue: "Plans realistic? Support, cooperation?" },
  { id: "V10", n: 10, name: "Future stress", cue: "Stressors ahead vs. coping ability?" },
];

/* subs: [letter, glance label, full published sub-item title] */
const HCR = [
  { id: "H1", scale: "H", title: "Violence", full: "History of problems with violence", cue: "Violence: child / teen / adult?",
    subs: [["a", "Child", "As a child (12 and under)"], ["b", "Teen", "As an adolescent (13–17)"], ["c", "Adult", "As an adult (18 and over)"]] },
  { id: "H2", scale: "H", title: "Other antisocial behaviour", full: "History of problems with other antisocial behaviour", cue: "Non-violent antisocial acts: child / teen / adult?",
    subs: [["a", "Child", "As a child (12 and under)"], ["b", "Teen", "As an adolescent (13–17)"], ["c", "Adult", "As an adult (18 and over)"]] },
  { id: "H3", scale: "H", title: "Relationships", full: "History of problems with relationships", cue: "Unstable/conflictual: intimate / non-intimate?",
    subs: [["a", "Intimate", "Intimate"], ["b", "Non-intimate", "Non-intimate"]] },
  { id: "H4", scale: "H", title: "Employment", full: "History of problems with employment", cue: "Work history unstable or poor?", subs: [] },
  { id: "H5", scale: "H", title: "Substance use", full: "History of problems with substance use", cue: "Substance problems: hx; impact on functioning", subs: [] },
  { id: "H6", scale: "H", title: "Major mental disorder", full: "History of problems with major mental disorder", cue: "Lifetime: psychotic / mood / other?",
    subs: [["a", "Psychotic", "Psychotic disorder"], ["b", "Mood", "Major mood disorder"], ["c", "Other", "Other major mental disorders"]] },
  { id: "H7", scale: "H", title: "Personality disorder", full: "History of problems with personality disorder", cue: "PD: antisocial-psychopathic / other?",
    subs: [["a", "ASPD/psychopathic", "Antisocial, psychopathic, and dissocial"], ["b", "Other PD", "Other personality disorders"]] },
  { id: "H8", scale: "H", title: "Traumatic experiences", full: "History of problems with traumatic experiences", cue: "Victimization / adverse upbringing?",
    subs: [["a", "Victim/trauma", "Victimization / trauma"], ["b", "Adverse rearing", "Adverse childrearing experiences"]] },
  { id: "H9", scale: "H", title: "Violent attitudes", full: "History of problems with violent attitudes", cue: "Attitudes condoning or excusing violence?", subs: [] },
  { id: "H10", scale: "H", title: "Treatment/supervision response", full: "History of problems with treatment or supervision response", cue: "Past noncompliance or poor response?", subs: [] },
  { id: "C1", scale: "C", title: "Insight", full: "Recent problems with insight", cue: "Insight: illness / violence risk / tx need?",
    subs: [["a", "Illness", "Mental disorder"], ["b", "Violence risk", "Violence risk"], ["c", "Tx need", "Need for treatment"]] },
  { id: "C2", scale: "C", title: "Violent ideation or intent", full: "Recent problems with violent ideation or intent", cue: "Recent violent thoughts, intent, plans?", subs: [] },
  { id: "C3", scale: "C", title: "Symptoms of major mental disorder", full: "Recent problems with symptoms of major mental disorder", cue: "Recent symptoms: psychotic / mood / other?",
    subs: [["a", "Psychotic", "Psychotic disorder"], ["b", "Mood", "Major mood disorder"], ["c", "Other", "Other major mental disorders"]] },
  { id: "C4", scale: "C", title: "Instability", full: "Recent problems with instability", cue: "Recent instability: affect / behaviour / cognition?",
    subs: [["a", "Affective", "Affective"], ["b", "Behavioural", "Behavioural"], ["c", "Cognitive", "Cognitive"]] },
  { id: "C5", scale: "C", title: "Treatment/supervision response", full: "Recent problems with treatment or supervision response", cue: "Recent: compliance / responsiveness?",
    subs: [["a", "Compliance", "Compliance"], ["b", "Responsiveness", "Responsiveness"]] },
  { id: "R1", scale: "R", title: "Professional services and plans", full: "Future problems with professional services and plans", cue: "Plan/services adequate for unit or discharge?", subs: [] },
  { id: "R2", scale: "R", title: "Living situation", full: "Future problems with living situation", cue: "Unit/placement: conflict, victims, access?", subs: [] },
  { id: "R3", scale: "R", title: "Personal support", full: "Future problems with personal support", cue: "Support available and prosocial?", subs: [] },
  { id: "R4", scale: "R", title: "Treatment/supervision response", full: "Future problems with treatment or supervision response", cue: "Tx/supervision: compliance / responsiveness?",
    subs: [["a", "Compliance", "Compliance"], ["b", "Responsiveness", "Responsiveness"]] },
  { id: "R5", scale: "R", title: "Stress or coping", full: "Future problems with stress or coping", cue: "Expected stressors vs. coping?", subs: [] },
];

/* MAPPING: V-RISK-10 item → HCR-20 V3 items rated directly beneath it (one location per HCR item).
 * related = documentation only (overlapping constructs rated elsewhere). */
const MAPPING = [
  { v: "V1", primary: ["H1"], related: ["H2"], why: "Same construct: lifetime/current violence (H1 sub-items = onset/course)." },
  { v: "V2", primary: ["C2"], related: ["H1", "H9"], why: "Current threats express violent ideation/intent; past threats inform H1/H9." },
  { v: "V3", primary: ["H5"], related: [], why: "Direct equivalent." },
  { v: "V4", primary: ["H6", "C3"], related: [], why: "'Previous' → H6 history; 'current' → C3 recent symptoms." },
  { v: "V5", primary: ["H7", "C4"], related: ["H8"], why: "PD → H7; V-RISK-10 stresses impulsive/unstable types → current instability C4." },
  { v: "V6", primary: ["C1", "C5"], related: ["H10"], why: "Insight into illness/behaviour/medication → C1; current engagement → C5." },
  { v: "V7", primary: [], related: ["C3", "C2"], why: "No direct HCR equivalent; informs C3a and C2 (rated above)." },
  { v: "V8", primary: ["H9"], related: ["H7"], why: "Coldness/indifference to harm overlaps violent attitudes (H9) and H7a; partial overlap." },
  { v: "V9", primary: ["R1", "R3", "R4"], related: [], why: "Plans, expected support, cooperation → R1, R3, R4." },
  { v: "V10", primary: ["R5", "R2"], related: [], why: "Stress/coping → R5; form's examples (victims, environment, access) → R2." },
];
/* Unmapped (rated on the 'Remaining' step): H2, H3, H4, H8, H10. */

const PRESENCE = [{ v: "N", label: "N", long: "Not present" }, { v: "P", label: "P", long: "Possibly/partially present" }, { v: "Y", label: "Y", long: "Present" }, { v: "O", label: "O", long: "Omit" }];
const RELEVANCE = [{ v: "L", label: "L", long: "Low relevance" }, { v: "M", label: "M", long: "Moderate relevance" }, { v: "H", label: "H", long: "High relevance" }];
const LMH = [{ v: "L", label: "Low" }, { v: "M", label: "Mod" }, { v: "H", label: "High" }];
const VR_REC = [{ v: "none", label: "No further RA" }, { v: "detailed", label: "Detailed RA" }, { v: "preventive", label: "Preventive measures" }];
