# MedRetire MY

**Your KKM career, day to day and to retirement.**

A free web app for doctors in the Malaysian government service (KKM, grades UD9 to UD15 and Gred Khas). Log your calls and leave, see when gaji comes in and whether on-call was paid, and know your real take-home, tax, promotions and pension or KWSP at retirement.

Live: https://mbmwgrf4zp-gif.github.io/medretire-my/

## What it does

**Day to day**
- **Your vitals:** rings for calls this month, payday countdown and leave used, plus more than 20 others to choose from (CPD, APC points, GCR leave banked, KWSP, savings and others)
- **Your service:** a calendar to log on-call, leave, postings and CPD; on-call claims marked as received
- **Tarikh gaji and pencen:** official pay dates, long gaps flagged, and a calendar file for your phone
- Small celebrations for gaji day, closed rings, service milestones, post-call mornings and more

**Pay and tax**
- Gaji, allowances and on-call (ETAP) under SSPA, month by month, with your payslip lines
- Income tax by year of assessment: reliefs with LHDN caps, exempt allowances, PCB refund or balance
- Private locum and FPP as separately paid, taxable lines

**Career and retirement**
- Time-based promotions to UD14, gazettement, and what-if comparisons (UD15, Gred Khas C, admin post, promotion delay)
- Pension, gratuity and GCR, or KWSP, at retirement
- Should I specialise, Stay or leave, and the Career Explorer

## Privacy

- Everything you enter stays in your browser's local storage on your phone. There is no server, account, analytics, tracking or cookies.
- It never asks for your name, IC number, staff number or email.
- Backups are files you save yourself (for example to iCloud Drive).
- Hosting is GitHub Pages, which sees the usual web request details.

## Install

Open the link in Safari (iPhone) or Chrome (Android), then **Share → Add to Home Screen** or **Install app**. It works offline after the first visit. On iPhone, the Home Screen app keeps its own data, separate from Safari.

## Disclaimer

Estimates only, not official figures. Not made, endorsed or checked by KKM, JPA, KWAP, KWSP or LHDN. Not financial, tax or legal advice. Your payslip, service record and official letters are what count. Rules change; Budget proposals are labelled until they become law. Use at your own risk.

## How it is built

| File | What it holds |
|---|---|
| `index.html` | The whole interface, in one file. It does not compute pay or tax rules |
| `engine.js` | Salary, allowances, on-call, promotions, pension, gratuity, GCR, KWSP, pay dates |
| `tax.js` | Income tax by year of assessment, reliefs and caps, PCB reconciliation |
| `sim.js` | Career Explorer; calls only `engine.js` and `tax.js` |
| `gp.js` | Go GP: the pay full-time GP work needs to match staying; calls only `engine.js` and `tax.js` |
| `private.js` | Go Private: stay, go now or go later, for specialists; rules only from `engine.js` and `tax.js` |
| `facilities.js` | KKM hospital and clinic list for postings |
| `sw.js`, `manifest.json` | Offline cache and install details |
| `SOURCES.md` | Every rule, its official source and whether the text was read (124 rules) |
| `SPEC.md` | Calculation specification |
| `tests/` | Automated tests (synthetic profiles only) |
| `REGRESSION.md` | Regression table from `tools/regression.js` |
| `CHANGELOG.md` | Release notes |

No build step and no dependencies: plain HTML, CSS and JavaScript.

### Run and test

```sh
python3 -m http.server 8000      # then open http://localhost:8000
node --test tests/*.test.js      # all tests
node tools/regression.js > REGRESSION.md
```

### Rules for changes

See `AGENTS.md`. In short: rules live in `engine.js` and `tax.js`, every rule has a row in `SOURCES.md` marked verified only when the official text was read, every rule change gets a test, work happens on a branch and is merged to `main` (which deploys) only with the owner's approval, and `sw.js` is bumped on every release.

## Main sources

JPA Pekeliling Perkhidmatan Bil. 1/2024 (SSPA) and its Lampiran; KKM and JANM circulars on allowances, on-call and tax-exempt payments; JANM SPANM on pay dates; JPA Bahagian Pencen; KWSP contribution rates; LHDN reliefs and rates; MOF Budget tax measures; MMC CPD guidelines. Full list with links in `SOURCES.md`.

## Credits

Fonts: IBM Plex Sans and IBM Plex Mono, SIL Open Font License 1.1.
