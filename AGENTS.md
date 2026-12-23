# Working on MedRetire MY

- Calculations live in `engine.js` (salary, allowances, pension, KWSP) and `tax.js` (income tax). The page (`index.html`) must not compute rules itself.
- Every rule needs a row in `SOURCES.md` with its verification status. Do not mark a rule verified unless the official text was read.
- Add a test in `tests/` for every rule change. Run `node --test tests/*.test.js` before committing.
- Work on a branch. Do not merge to `main` (which deploys to GitHub Pages) without the owner's approval.
- No personal identifiers (NRIC, staff number). Inputs stay in the browser's localStorage. No analytics.
- Bump `CACHE` in `sw.js` on every release so installed apps update.
- Tax: rules must be versioned by year of assessment. Aggregate all income streams once a year; never tax streams separately.

- sim.js (career earnings explorer) must only call engine.js and tax.js; never duplicate pay rules there. Tests in tests/sim.test.js. The same goes for gp.js (Go GP comparison), tests in tests/gp.test.js, and for private.js (Go Private), tests in tests/private.test.js.
- After changing any calculation, run `node tools/regression.js > REGRESSION.md` and check every row passes.
