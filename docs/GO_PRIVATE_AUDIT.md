# Go Private: audit of v2.75.0

Branch `feature/go-private`, built 23 Dec 2026. **Not merged and not live.**

## Checks
- `node --test tests/*.test.js`: 369 passed, 0 failed (327 before; 42 new)
- `node tools/regression.js`: 31 rows pass, file unchanged
- Browser (Chrome) at 320, 375, 390, 768 and 1280 px: no sideways scrolling, no clipped text, no page errors
- Offline after first load; no request to any outside address; saved plan survives reload, backup and restore
- Specialise, Stay or leave and Go GP still open and show results

## Faults found and fixed while building
1. A payment delay typed on the screen was read as text, so fees never arrived and the page said "Out of range". "Go later" had the same fault. Amounts are now turned into numbers once, and a test types every field as text
2. A blank contract type was treated as a salary. It is now refused
3. Starting fresh with everything left the Go GP plan on the phone. It now clears Go GP and Go Private too (that button itself was read in code, not clicked in a browser test)

## The owner's 50 scenarios
| Result | Scenarios |
|---|---|
| Tested by unit tests | P01-P07, P10-P12, P14, P16-P44, P49 |
| Checked in the browser | P35, P45 (offline, backup, restore), P47, P48 (tabs open; chart uses the same monthly rows as the tables) |
| Partly | P46: new cache name and file list load; an upgrade from an installed v2.74.0 was not simulated. P50: help says doctor's fees only and MMC limits are stated; the app cannot detect a wrong entry |
| **Not covered** | P08 repayable advance, P09 salary plus own fees, P13 standalone clinic company, P15 personal costs kept apart from allowed costs |

P32: by the owner's choice there is no inflation switch; the test proves the setting changes nothing here.

## What a sceptical KKM specialist should ask
- **"RM25,000 beats staying?"** Only with approved optional retirement. If the example doctor resigns, the target is about RM32,900
- **"Why am I ahead in year one?"** Gratuity and GCR arrive early. The page says so
- **"Does working to 65 flatter private?"** Yes, staying stops at 60. The page says so
- **"Pay from work looks like savings."** It is money received, not kept. The page says so
- **"My offer never rises?"** The default is 0%. Rises are in More options
- **"Is my contract a salary or fees?"** The page cannot know. It says to check the contract

## Estimates that need a tax agent or HR
- Own fees are taxed when earned, even if paid late; unpaid fees are assumed written off
- Set-up costs are not deducted; capital allowances and losses carried forward are not modelled
- Tax is spread evenly, not by PCB or CP500 dates
- KWSP from 60: rates and one example checked; full Third Schedule Part E not checked
- Optional retirement still needs approval; survivor pension and medical benefits are not valued

## Files changed
`private.js`, `tests/private.test.js`, `docs/GO_PRIVATE_AUDIT.md` (new); `index.html`, `engine.js` (KWSP from 60), `gp.js` (shares one helper), `sw.js`, `SOURCES.md` (rows 133-136), `CHANGELOG.md`, `README.md`, `AGENTS.md`
