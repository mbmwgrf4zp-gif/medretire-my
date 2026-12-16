# Changelog

## 0.5.0 (review branch, not deployed)
Accuracy release following an external audit of 0.4. Each audit finding was checked against sources before changing code (see SOURCES.md).

Fixed
- GCR maximum raised from 150 to 180 days (from 1 Jan 2023). Early encashment of up to 90 days now counts toward the 180. No GCR on resignation.
- Promotion salary: old-grade increment brought forward when promotion is on or before the increment date; increment is the higher of new and previous grade KGT; above-maximum cases flagged for JPA. Previously: always new-grade KGT, never brought forward.
- Increment near the maximum: added para 54(b)(ii), paying the gap up to the maximum when it lies between KGM and KGT. Affects UD15 in particular.
- On-call (ETAP) rates updated to those in force from 1 Oct 2025. Old rates kept for months before that date.
- Specialist status is now its own input (houseman, MO, trainee, SWE, gazetted) and no longer follows the BIP tick box. Added BIPPW during SWE. SWE doctors use MO on-call rates.
- Pension is no longer shown when the doctor is not eligible: under 10 years of service or resignation. Medical retirement flagged as not fully modelled.
- Inflation: each future pension payment is now discounted from its own date, to today's money. Previously the whole stream was discounted only to the retirement date, which overstated the pension.
- Backdated promotion arrears now rebuilt month by month, correct when the period spans an increment.
- KWSP contributions computed in wage bands with rounding, as in the Third Schedule (banding still to be verified).
- On-call has an end age and is shown in lifetime totals separately from gaji.
- Validation added for impossible or inconsistent inputs.

Added
- engine.js: calculation engine separate from the page.
- tests/engine.test.js: 36 regression tests, including Lampiran D3-7 and D3-9 worked examples and the payslip of December 2026. Run with `node --test tests/engine.test.js`.
- SOURCES.md, SPEC.md, this changelog.

Known gaps
- Increment date after promotion other than on the increment date is not yet verified.
- Full ETAP table and the Third Schedule bands still need the official documents.
- Not modelled: minimum and survivor pension, contract gratuity, JUSA, regional allowances, KWSP withdrawals and account splits, income tax.

## 0.4.2
Backdated pending promotions with arrears estimate.

## 0.4.1
BIPK and BISH; payslip-coded pay lines; on-call separate from gaji.

## 0.4.0
Doctor allowances and monthly pay card.

## 0.3.x
Redesign, bundled IBM Plex fonts, teal icon.
