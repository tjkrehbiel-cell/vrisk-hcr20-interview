/* V-RISK-10 → HCR-20 V3 guided interview — item data and mapping.
 *
 * COPYRIGHT NOTE
 *  - HCR-20 V3 (Douglas, Hart, Webster & Belfrage, 2013; Mental Health, Law, and Policy
 *    Institute, Simon Fraser University). Only short item/sub-item titles are used here.
 *    No definitions, indicators, or coding rules from the manual are reproduced.
 *    All prompting questions below are original, neutral interview prompts.
 *    Ratings must follow the evaluator's licensed HCR-20 V3 manual.
 *  - V-RISK-10 (Hartvig, Roaldset, Moger, Østberg & Bjørkly, 2011; © SIFER / Oslo
 *    University Hospital). Only short item names are used; prompts are original.
 *    Official form: https://www.sifer.no (V-RISK-10 English checklist).
 *
 * SOURCES for structure
 *  - V-RISK-10 English checklist, version 28.04.2008–17.08.2024 (SIFER, Oslo University Hospital):
 *    10 items, each No / Maybe-moderate / Yes / Do not know; overall clinical evaluation
 *    LOW / MODERATE / HIGH; suggestion: No risk assessment / More detailed risk assessment /
 *    Implementation of preventive measures.
 *  - Hartvig, Roaldset, Moger, Østberg & Bjørkly (2011) European Psychiatry 26:92-99 (inpatient validation).
 *  - Roaldset, Hartvig & Bjørkly (2011) Psychiatry Research 187:203-209 (post-discharge validation);
 *    items scored 0/1/2, total 0–20.
 *  - Douglas, Hart, Groscup & Litwack (2014) "Assessing violence risk", HCR-20 V3 Table 1
 *    (items and sub-items); Douglas & Belfrage (2014) HCR-20 V3 overview.
 */

const VR_OPTIONS = [
  { v: 0, label: "No", sub: "0" },
  { v: 1, label: "Maybe / moderate", short: "Maybe", sub: "1" },
  { v: 2, label: "Yes", sub: "2" },
  { v: "dk", label: "Don't know", short: "Don't know", sub: "–" },
];

const VRISK = [
  { id: "V1", n: 1, name: "Previous and/or current violence", phase: "History",
    prompts: [
      "Has there been a time you physically hurt or attacked someone? Tell me about the most serious time.",
      "How often has that happened, and how recently — including here on the unit?",
      "Was anyone injured, or was a weapon or object involved?" ] },
  { id: "V2", n: 2, name: "Previous and/or current threats (verbal/physical)", phase: "History",
    prompts: [
      "Have you threatened to hurt anyone — in words, messages, or gestures?",
      "Who were the threats directed at, and what was going on at the time?",
      "Are there people you feel like threatening or hurting now?" ] },
  { id: "V3", n: 3, name: "Previous and/or current substance abuse", phase: "History",
    prompts: [
      "What alcohol, drugs, or non-prescribed medicines have you used, and how much?",
      "Has use ever affected your health, work, school, relationships, or legal situation?",
      "Were you using around the times of past aggression?" ] },
  { id: "V4", n: 4, name: "Previous and/or current severe mental illness", phase: "History",
    prompts: [
      "What diagnoses or treatment have you had for mental health problems?",
      "Have you heard or seen things others did not, or held beliefs others disputed?",
      "How have those experiences been in the last few weeks?" ] },
  { id: "V5", n: 5, name: "Personality disorder", phase: "History",
    prompts: [
      "How would people who know you well describe you over the long term?",
      "Do you tend to act on impulse, have intense mood swings, or distrust people generally?",
      "Has anyone discussed a personality-related diagnosis with you?" ] },
  { id: "V6", n: 6, name: "Shows lack of insight into illness and/or behaviour", phase: "Current",
    prompts: [
      "Why do you think you are here, and what led up to it?",
      "Do you think you have a mental health condition? Does treatment or medication help?",
      "Looking back on past incidents, how do you see your own part in them?" ] },
  { id: "V7", n: 7, name: "Suspicion", phase: "Current",
    prompts: [
      "Do you feel people here or elsewhere are against you or trying to harm you?",
      "Do you find you need to stay on guard around others?",
      "(Observation) Guarded, watchful, or mistrustful during the interview?" ] },
  { id: "V8", n: 8, name: "Shows lack of empathy", phase: "Current",
    prompts: [
      "How do you think the people involved in past incidents were affected?",
      "How do you feel about what happened to them?",
      "(Observation) Emotional coldness or indifference to others' situations?" ] },
  { id: "V9", n: 9, name: "Unrealistic planning", phase: "Future",
    prompts: [
      "What is your plan for the next few months — where will you live, what will you do?",
      "Who do you expect to help you, and have they agreed to that?",
      "How do you feel about following the treatment and supervision plan?" ] },
  { id: "V10", n: 10, name: "Future stress situations", phase: "Future",
    prompts: [
      "What situations ahead are likely to be stressful for you?",
      "Will you be around people you have had conflict with, alcohol or drugs, or weapons?",
      "When things get stressful, what do you do to cope?" ] },
];

/* HCR-20 V3: short item / sub-item titles only (public, e.g. Douglas et al. 2014 Table 1). */
const HCR = [
  { id: "H1", scale: "H", title: "History of problems with violence",
    subs: [["a", "As a child (12 and under)"], ["b", "As an adolescent (13–17)"], ["c", "As an adult (18 and over)"]],
    prompts: ["When was the first time you were in a fight or hurt someone?", "Any aggression in childhood, teenage years, and adulthood?"] },
  { id: "H2", scale: "H", title: "History of problems with other antisocial behaviour",
    subs: [["a", "As a child (12 and under)"], ["b", "As an adolescent (13–17)"], ["c", "As an adult (18 and over)"]],
    prompts: ["Apart from violence, any trouble with rule-breaking, theft, or arrests — and at what ages?"] },
  { id: "H3", scale: "H", title: "History of problems with relationships",
    subs: [["a", "Intimate"], ["b", "Non-intimate"]],
    prompts: ["How have your partner relationships gone over the years?", "Do you have lasting friendships or family ties?"] },
  { id: "H4", scale: "H", title: "History of problems with employment", subs: [],
    prompts: ["What is the longest job you have held? How have jobs usually ended?"] },
  { id: "H5", scale: "H", title: "History of problems with substance use", subs: [],
    prompts: ["Over your life, what problems has substance use caused you?"] },
  { id: "H6", scale: "H", title: "History of problems with major mental disorder",
    subs: [["a", "Psychotic disorder"], ["b", "Major mood disorder"], ["c", "Other major mental disorders"]],
    prompts: ["Over your life, which mental health conditions have you been treated for?"] },
  { id: "H7", scale: "H", title: "History of problems with personality disorder",
    subs: [["a", "Antisocial, psychopathic, and dissocial"], ["b", "Other personality disorders"]],
    prompts: ["Have long-standing patterns in how you relate to people caused problems across settings?"] },
  { id: "H8", scale: "H", title: "History of problems with traumatic experiences",
    subs: [["a", "Victimization / trauma"], ["b", "Adverse childrearing experiences"]],
    prompts: ["What was it like growing up?", "Have you been hurt, neglected, or through very frightening events?"] },
  { id: "H9", scale: "H", title: "History of problems with violent attitudes", subs: [],
    prompts: ["When, if ever, do you think it is okay to hurt someone?", "How do you view people you have harmed?"] },
  { id: "H10", scale: "H", title: "History of problems with treatment or supervision response", subs: [],
    prompts: ["How have you done with past treatment, medication, probation, or conditional release?"] },
  { id: "C1", scale: "C", title: "Recent problems with insight",
    subs: [["a", "Mental disorder"], ["b", "Violence risk"], ["c", "Need for treatment"]],
    prompts: ["Recently, how do you understand your condition, your risk of hurting someone, and your need for treatment?"] },
  { id: "C2", scale: "C", title: "Recent problems with violent ideation or intent", subs: [],
    prompts: ["Lately, have you had thoughts, urges, or plans to hurt someone? Anyone specific?"] },
  { id: "C3", scale: "C", title: "Recent problems with symptoms of major mental disorder",
    subs: [["a", "Psychotic disorder"], ["b", "Major mood disorder"], ["c", "Other major mental disorders"]],
    prompts: ["Lately, any voices, unusual beliefs, very low or high mood, or other symptoms?"] },
  { id: "C4", scale: "C", title: "Recent problems with instability",
    subs: [["a", "Affective"], ["b", "Behavioural"], ["c", "Cognitive"]],
    prompts: ["Lately, how steady have your moods, actions, and thinking been?"] },
  { id: "C5", scale: "C", title: "Recent problems with treatment or supervision response",
    subs: [["a", "Compliance"], ["b", "Responsiveness"]],
    prompts: ["Lately, are you taking treatment as agreed, and is it helping?"] },
  { id: "R1", scale: "R", title: "Future problems with professional services and plans", subs: [],
    prompts: ["What services and follow-up are lined up for you, and are they realistic?"] },
  { id: "R2", scale: "R", title: "Future problems with living situation", subs: [],
    prompts: ["Where will you be living, and who else will be there or nearby?"] },
  { id: "R3", scale: "R", title: "Future problems with personal support", subs: [],
    prompts: ["Who will you be able to rely on, and are they a positive influence?"] },
  { id: "R4", scale: "R", title: "Future problems with treatment or supervision response",
    subs: [["a", "Compliance"], ["b", "Responsiveness"]],
    prompts: ["How likely is it you will keep to treatment and supervision going forward, and will it help?"] },
  { id: "R5", scale: "R", title: "Future problems with stress or coping", subs: [],
    prompts: ["What stresses are coming up, and how will you handle them?"] },
];

/* MAPPING: V-RISK-10 item → HCR-20 V3 items discussed in the same conversation.
 * primary  = full HCR card shown directly beneath the V-RISK-10 card (rated here).
 * related  = HCR items already/also informed by this conversation; shown as tappable chips
 *            (opens the same shared card inline; one rating per HCR item, never duplicated).
 * Each HCR item has at most ONE primary location; unmapped items go to "Complete remaining".
 */
const MAPPING = [
  { v: "V1", primary: ["H1"], related: ["H2"],
    why: "Same construct: lifetime/current physical violence. H1 sub-items (child/adolescent/adult) are covered by asking about onset and course. H2 (other antisocial behaviour) often surfaces in the same history." },
  { v: "V2", primary: ["C2"], related: ["H1", "H9"],
    why: "Current threats are the observable expression of violent ideation/intent (C2). Past threats also inform H1 (threatened harm) and H9 (attitudes supporting violence)." },
  { v: "V3", primary: ["H5"], related: [],
    why: "Direct equivalent: history of substance use problems." },
  { v: "V4", primary: ["H6", "C3"], related: [],
    why: "V-RISK-10 asks previous AND current severe mental illness: 'previous' → H6 (history), 'current' → C3 (recent symptoms). Both share psychotic / mood / other sub-items." },
  { v: "V5", primary: ["H7", "C4"], related: ["H8"],
    why: "Direct equivalent for personality disorder (H7). V-RISK-10 emphasizes impulsive/emotionally unstable types, whose current expression is affective/behavioural/cognitive instability (C4). Developmental history (H8) is often reached here." },
  { v: "V6", primary: ["C1", "C5"], related: ["H10"],
    why: "Lack of insight into illness, behaviour, and need for medication maps to C1 (mental disorder / violence risk / need for treatment). Current engagement with medication flows to C5; the past pattern informs H10." },
  { v: "V7", primary: [], related: ["C3", "C2"],
    why: "No single HCR-20 V3 equivalent. Suspicion informs recent psychotic/paranoid symptoms (C3a) and any hostile intent toward perceived persecutors (C2), both already rated above." },
  { v: "V8", primary: ["H9"], related: ["H7"],
    why: "Emotional coldness and indifference to others' harm overlap with attitudes that condone or minimize violence (H9) and with callous/psychopathic features (H7a). Partial overlap — rate each per its own definition." },
  { v: "V9", primary: ["R1", "R3", "R4"], related: [],
    why: "V-RISK-10 unrealistic planning covers future plans, expected family/professional support, and cooperation/motivation with plans → R1 (services and plans), R3 (personal support), R4 (future treatment/supervision response)." },
  { v: "V10", primary: ["R5", "R2"], related: [],
    why: "Future stress and coping → R5. The V-RISK-10 examples (homelessness, proximity to potential victims, violent environment, access to weapons, substances) are largely living-situation factors → R2." },
];
/* Unmapped (rated in 'Complete remaining HCR-20 V3'): H2, H3, H4, H8, H10 — plus any item skipped or left unrated. */

const PRESENCE = [
  { v: "N", label: "N", long: "Not present" },
  { v: "P", label: "P", long: "Possibly / partially present" },
  { v: "Y", label: "Y", long: "Present" },
  { v: "O", label: "Omit", long: "Omitted (insufficient information)" },
];
const RELEVANCE = [
  { v: "L", label: "Low" }, { v: "M", label: "Moderate" }, { v: "H", label: "High" },
];
const LMH = [{ v: "L", label: "Low" }, { v: "M", label: "Moderate" }, { v: "H", label: "High" }];
const VR_REC = [
  { v: "none", label: "No further risk assessment" },
  { v: "detailed", label: "More detailed risk assessment" },
  { v: "preventive", label: "Implement preventive measures" },
];
