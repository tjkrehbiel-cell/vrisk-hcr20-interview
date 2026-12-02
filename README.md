# V-RISK-10 → HCR-20 V3 guided interview (PWA)

Live: https://tjkrehbiel-cell.github.io/vrisk-hcr20-interview/

A phone web app for iPhone and Android. You can install it to the home screen, and it works offline. It walks through the 10 V-RISK-10 items in order. Under each one (rose card), it shows the HCR-20 V3 items (sage-green cards) that the same conversation informs, so you can answer both instruments in one interview. Any HCR-20 V3 item can be skipped to a "Finish later" queue. Unpaired and skipped items are collected in a "Complete remaining HCR-20 V3" section, grouped H, C, and R. At the end you get a V-RISK-10 total (0–20) with the clinician's judgment and suggested next step. The HCR-20 V3 sheet is filled in as far as you got, with presence, sub-items, relevance, deferred and pending items marked, formulation, scenarios, management, and the summary risk ratings. You can print it or save it as a PDF, and export or import the case as JSON.

## Email (encrypted only, v1.1.0)
The Report screen has an **Email (encrypted)** button. Encryption is the only option. The app never offers an unencrypted attachment, and it never puts report content in an email body.
1. Pick a recipient from the quick list (default first, then most-used, favorites, and recent addresses), or type one. The address format is checked.
2. Enter a password (at least 10 characters) and confirm it. A strength hint is shown. The password is never stored, and the form clears it as soon as the file is encrypted.
3. **Encrypt report:** the app builds the PDF report and packs it into an **AES-256 encrypted ZIP** (WinZip AE-2, which zip.js produces). This all happens on the device, using libraries bundled in `vendor/` (jsPDF, jsPDF-AutoTable, zip.js). Nothing comes from a CDN.
4. **Share encrypted file to Mail…** uses the Web Share API with the file attached. The subject is the title, and the recipient's address is copied to the clipboard. If the device can't share files, **Save encrypted file & open Mail** saves the ZIP and opens a `mailto:` with the To address and subject. Its body says only "Encrypted report attached separately; password provided by phone/text."

The subject is `<secure tag> Risk assessment - <case code> - <YYYY-MM-DD>`. The secure-email subject tag (for example `[secure]`) is set under Email settings.

Saved addresses (favorites with labels, an optional default, the last 5 recent addresses, and use counts) are stored in this device's localStorage only. You can edit or delete them, clear them separately, and "Erase all" also removes them.

Recipients open the ZIP with 7-Zip, WinZip, Keka, The Unarchiver, or a similar tool. The built-in Windows and macOS zip tools may not open AES-encrypted ZIPs. Inside the ZIP, the file name (which includes the case code) is not encrypted. This is standard for the ZIP format.

## Privacy
- All data is stored only in the device's `localStorage`. The app has no server, no analytics, and makes no network requests (CSP `connect-src 'none'`).
- Each case can be wiped on its own, and there's an "Erase all" button.
- Use only a non-identifying case label, such as initials or a code. Never enter names, MRNs, or dates of birth.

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
