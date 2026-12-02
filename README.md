# V-RISK-10 → HCR-20 V3 inpatient exam tool (PWA) — v2.0.0

Live: https://tjkrehbiel-cell.github.io/vrisk-hcr20-interview/

This is a single-session tool for a skilled examiner who already knows both forms. It shows glance cues, not a script.
- **Start:** tap Admission or Discharge. The exam date and time are recorded and the timer starts (tap it to pause). Inpatient only. The R items use the institutional context.
- **Items:** each V-RISK-10 row (rose) has its paired HCR-20 V3 rows (sage) directly below it. Each row shows the code, a short title, and a 3–8 word cue. HCR rows have presence N/P/Y/O, relevance L/M/H, inline sub-item toggles (tap to cycle N→P→Y→clear), a ✎ note button, and ⏭ skip.
- **Remaining:** H2, H3, H4, H8 and H10 are not paired with a V-RISK-10 item, so they have their own step. A Judgments step follows (V-RISK-10 risk and next step; HCR case prioritization, serious physical harm, imminent violence; optional formulation).
- **Overview:** a grid of all 30 items. Open and skipped items are highlighted. Tap any cell to fill it in, and the app returns to the Overview. The Overview shows the scores, the duration, and a Finish-timer button.
- **Output:** "Encrypt & email report" is the main button. It makes an AES-256 ZIP of a compact PDF report and opens the share sheet. If the phone can't share files, it saves the ZIP and opens a mailto with the To address and subject only. Any password of 1 character or more works. The password is never stored and is cleared after encrypting. Print is a secondary button.
- **Identifier:** none besides the exam date/time and duration. Subject and file name are `[tag] Risk assessment - Admission|Discharge - YYYY-MM-DD HHMM`.
- **Storage:** one autosaved session in localStorage. "New exam" wipes it after you confirm.

## Privacy
- All data is stored only in the device's `localStorage`. The app has no server, no analytics, and makes no network requests (CSP `connect-src 'none'`).
- "New exam" wipes the single stored session. Old v1 cases (if any) can be erased from the start screen.
- The only identifier is the exam date/time and duration.

## Copyright
- **HCR-20 V3** © Douglas, Hart, Webster & Belfrage (2013). The app shows only short item and sub-item titles, the same ones published in Douglas et al. (2014), Table 1. The prompts are original and do not reproduce the manual's definitions, indicators, or coding rules. Rate items according to your licensed manual. HCR-20 V3 is structured professional judgment, so it has no numeric cut-off. The item count in the report is labeled as descriptive only.
- **V-RISK-10** © SIFER / Oslo University Hospital. The app shows only short item names, and the prompts are original. The official checklist (with scoring examples) is at sifer.no.

## Mapping (V-RISK-10 → HCR-20 V3)
The pairings, with the reasoning for each, are in the `MAPPING` table in `data.js`. "Primary" items get a full card beneath the V-RISK-10 item. "Related" items appear as chips that open the same shared rating.

| V-RISK-10 item | Primary HCR-20 V3 | Related |
|---|---|---|
| 1 Previous and/or current violence | H1 | H2 |
| 2 Previous and/or current threats | C2 | H1, H9 |
| 3 Previous and/or current substance abuse | H5 | — |
| 4 Previous and/or current severe mental illness | H6, C3 | — |
| 5 Personality disorder | H7, C4 | H8 |
| 6 Lack of insight into illness and/or behaviour | C1, C5 | H10 |
| 7 Suspicion | — | C3, C2 |
| 8 Lack of empathy | H9 | H7 |
| 9 Unrealistic planning | R1, R3, R4 | — |
| 10 Future stress situations | R5, R2 | — |

Items not paired with a V-RISK-10 item: H2, H3, H4, H8, H10.

## Sources
- V-RISK-10 English checklist, version 28.04.2008–17.08.2024 (SIFER, Oslo University Hospital).
- Hartvig et al. (2011). *European Psychiatry*, 26, 92–99.
- Roaldset, Hartvig & Bjørkly (2011). *Psychiatry Research*, 187, 203–209.
- Douglas, Hart, Webster & Belfrage (2013). *HCR-20 V3*. Simon Fraser University.
- Douglas, Hart, Groscup & Litwack (2014). "Assessing violence risk", Table 1.
