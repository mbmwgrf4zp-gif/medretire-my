# Calculation specification

All rules live in `engine.js`. Numbers in [brackets] refer to rows in SOURCES.md. Months are indexed as year × 12 + (month − 1). Money is kept to two decimals.

## 1. Salary path
- Start state today: basic from the payslip, grade, optional KUP KGT, and whether this year's increment has already been given (increment month on or before the current month).
- Each month, in this order:
  1. Assumed pay revision (January, every N years). Projection only.
  2. Promotion, if dated this month. If the month is on or before the increment month and this year's increment has not been given, the old-grade increment is given first [6]. New salary = max(new grade minimum, salary + max(new KGT, last increment actually received)) [7]. Above-maximum cases are flagged [9]. The increment month becomes the first month of the promotion's quarter, from the following year [40].
  3. Annual increment on the increment month, once per year, under para 54 [3]:
     - at or above maximum: KGM
     - gap to maximum ≥ KGT: KGT (or KUP)
     - gap < KGM: KGM
     - KGM ≤ gap < KGT: the gap, to the maximum
- Final year: if compulsory retirement falls before that year's increment date, the increment is given for the day before retirement [11][41]. The retirement month is paid pro rata for the days before the birthday.

## 2. Backdated, pending promotion
A promotion dated on or before today is treated as approved but not yet paid. The salary on the promotion date is rebuilt by undoing old-grade increments since then. Both paths (old grade, new grade) are run month by month to today. Arrears = sum of the monthly differences in gross gaji (basic, fixed allowances, doctor allowances). Today's basic for the projection is the new path's value.

## 3. Allowances
- Fixed allowances (imbuhan tetap) by grade [12], plus any user-entered extra. Count for GCR and KWSP wages.
- Career status at each month: gazetted from the gazettement date, SWE from the SWE start date, otherwise the status chosen. Status is independent of allowance tick boxes.
- BIP for gazetted specialists [13]; BIPPW in SWE for UD10–UD14 [14]; hospital admin allowance replaces either if higher [16]; BIPP [17]; BIPK [18]; BISH [19]; PKD [23]; houseman flexi [22].
- On-call: nights × ETAP rate for the month's status and date [20][21], until the chosen end age. Paid separately, not part of gaji.

## 4. KWSP
- Wage = basic + fixed allowances, plus each doctor allowance or payslip line the user classifies as a KWSP wage [35]. Defaults: BIP/BIPPW/admin and BISH count, BIPK does not, matched to a real payslip [53].
- Contribution by band, integer arithmetic [34]; employee 11%, employer 13% / 12% [33]. Pension scheme: no contributions except voluntary.
- Savings before 55 become Akaun 55; contributions from 55 go to Akaun Emas, locked until 60 [36]. Leaving before 55: nothing accessible until 55.
- Dividend: monthly accrual at rate ÷ 12 on the running balance, credited each December. Simplified.

## 5. Retirement benefits
- Reckonable months = retirement month − service start − non-reckonable months.
- Pension scheme, compulsory, optional or medical retirement, months ≥ 120: pension = final basic × min(months, 360) / 600; gratuity = 0.075 × months × final basic [24][25]. Under 120 months: not calculated [26]. Resignation: none.
- Optional retirement: pension from age 55 [27].
- GCR days = min(days entered, 180 − early encashment, capped at 90) [28][29]; none on resignation [32]. GCR = days / 30 × (final basic + fixed allowances) [30], both schemes [31].

## 6. Comparison and inflation
- Pension stream: monthly from the start age to the plan-to age, growing by the user's rate each year.
- Present value in today's money: each payment × (1 + inflation)^(−months from today ÷ 12). Lump sums discounted from the retirement month.
- KWSP drawdown shown separately as a level monthly amount that runs the balance to zero by the plan-to age. It isn't added to the balance, so nothing is counted twice.
- The scheme the user doesn't hold is labelled hypothetical.

## 7. Validation
Any error hides all results. Errors: negative money, missing dates, retirement in the past, plan-to age at or below retirement age, promotions out of order or after retirement, UD15 without gazettement by that date, more than 31 on-call nights, early GCR over 90 days, future service start, invalid retirement age, medical retirement, contract appointment with pension scheme, optional retirement without age 40 and 10 years.

## 8. Ledger
One row per month from next month to the retirement month: grade, status, increment month, basic, increment, promotion adjustment, each allowance, other payslip lines, gross, on-call, KWSP wage, employee and employer KWSP, voluntary, dividend credited, closing balance. Exported as CSV.

## 9. App structure (0.9)
- Views by hash: #home, #setup, #profile, #income, #career, #compare, #reference. One profile object in localStorage key `medretire`, migrated from earlier versions on load.
- Without a saved profile every view shows the sample profile with a banner; the profile is saved only after the user changes an input.
- Stay or leave: for a chosen age A, the engine runs three variants of the profile: as entered; retType optional at A (permanent pension-scheme officers only); resignation at A. A variant with validation errors shows the first error instead of figures. Government money today = present value of take-home after tax to leaving, plus lump sums and KWSP at leaving, plus pension to the plan-to age.

- Setup (#setup): five questions, one per screen: role and grade, date of birth, service start, scheme, basic salary (or the grade starting salary, RM3,130 for UD9). The retirement figure at the top is recomputed after each answer. On finish the answers fill the full profile: compulsory retirement at 60, permanent appointment, no assumed promotions, housemanship end 24 months after start for housemen, other fields at their defaults. Everything can be refined in Your details.
- Home with a profile: retirement figure first (KWSP balance, or monthly pension for pension-scheme officers), then basic salary as a step line from today to retirement, then next increment, pending promotion arrears, take-home and drawdown.
- Income: this month's pay laid out like a payslip (codes, items, amounts, Jumlah gaji, EPF under Potongan for KWSP-scheme officers). An EPF check asks whether the payslip matches; if not, the user enters the payslip figure and the app finds the set of doctor allowances counted for KWSP that reproduces it, closest to current settings, and offers to apply it.
- Tabs within views (1.0): Income (Overview, Tax, Ledger), Career (Explore, My path, Retirement; opens on My path once a profile exists), Compare (Stay or leave, Pension or KWSP). Home leads with retirement money for gazetted specialists and anyone 45 or older, otherwise with average take-home.
- Stay or leave summary = present value of government money staying to retirement age minus resigning at the chosen age (take-home after tax, lump sums, KWSP, pension to the plan-to age, discounted at inflation).
- Designation (1.1) is derived, not stored: statusAt gives HO, MO (TR shown as MO), SWE (gazetting specialist) or SP. A gazetted specialist is Consultant from consDate when consRoute is set (empty date: already recognised), Consultant at Gred Khas/Utama C, Senior consultant at B and above. Designation never changes pay. Eligibility for MDAC assessment = gazettement + 120 months.
- Earnings explorer (1.2, sim.js): hypothetical doctor appointed this month at UD9 RM3,130, age 25, HO for 24 months, TPG by appointment quarter, promotions at editable completed-year offsets, gazetting 6 months before the gazettement year on the specialist pathway. Runs MR.project with these inputs; service year k = months start+12k to start+12k+11, averaged; tax per service year with MRTax.assess at that calendar year's rules (2026 minimum). Take-home = gross + on-call − employee KWSP − tax.
