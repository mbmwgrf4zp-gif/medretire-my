# Source register

Status key: **Verified** means the source text was opened and read on the date shown. **Partly verified** means part of the rule was read and the rest is inferred or taken from a secondary source. **Unverified** means not yet checked against the official text.

| # | Rule in engine.js | Source | Where | Status | Checked |
|---|---|---|---|---|---|
| 1 | Salary min, max, KGT, KGM for UD9–UD15 (`G`) | Pekeliling Perkhidmatan Bil. 1/2024 (SSPA), Lampiran D1 | docs.jpa.gov.my/docs/sspa/SSPA_LAMPIRAN_D.pdf | Verified | 16 Dec 2026 |
| 2 | UD9 entry salary RM3,130 | PP 1/2024, Lampiran B11-163 | PP_SSPA_INDUK_COMBINED.pdf | Verified | 16 Dec 2026 |
| 3 | Increment near maximum, all branches (`increment`) | PP 1/2024 paras 51–54 | Induk, pp. 37–39 | Verified | 16 Dec 2026 |
| 4 | KGM regression 13,491.65 → 13,811.90 | Lampiran D3-9 | Lampiran D p. 13 | Verified | 16 Dec 2026 |
| 5 | Promotion on TPG date: increment first, new KGT, TPG kept | Lampiran D3-7 | Lampiran D p. 10 | Verified | 16 Dec 2026 |
| 6 | Promotion on or before TPG: old-grade PGT brought forward first | JPA PPSM UP.3.1.2 para 7.3 | docs.jpa.gov.my/docs/myppsm/PPSM/UP/Pemangkuan-dan-kenaikan-pangkat/91/ | Verified (page 86) | 16 Dec 2026 |
| 7 | Promotion increment = higher of new-grade KGT or the last annual increment actually received in the previous grade | P.U. (A) 163/2017, reg. 4(2) | docs.jpa.gov.my/docs/myppsm/PA/pua2017/4/ | Verified | 16 Dec 2026 |
| 8 | Promotion after TPG: no PGT brought forward | JPA PPSM UP.3.1.2 | page 92 | Verified | 16 Dec 2026 |
| 9 | Promotion above grade maximum referred to JPA (paras 8, 9) | JPA PPSM UP.3.1.2 | page 86 | Verified; app flags only | 16 Dec 2026 |
| 10 | TPG after promotion set by promotion quarter (row 40); replaces the 0.5 rule that kept the old TPG | see row 40 | — | Superseded | 16 Dec 2026 |
| 11 | PGT brought forward in final year before compulsory retirement | PP 1/2024 paras 56(a), 58(a) | Induk p. 39 | Verified | 16 Dec 2026 |
| 12 | ITKA, Keraian, ITP by grade (`IT`); ITP 25% in quarters | Lampiran E, E4-U89, E4-U90, E4-U91 | SSPA_LAMPIRAN_E.pdf pp. 182–191 | Verified | 16 Dec 2026 |
| 13 | BIP by grade (`BIP`) | Lampiran E, E4-U23 | pp. 62–65 | Verified | 16 Dec 2026 |
| 14 | BIPPW during SWE, same rate as BIP, Gred 10–14 | KKM statement, 14 Jul 2025 (Bernama, RTM) | news reports of KKM statement | **Partly verified**: JPA circular JPA(S).800-6/3/34 (6) not read | 16 Dec 2026 |
| 15 | SWE doctors paid on-call at MO rate until gazetted | KKM statement, 21 Nov 2026 (Bernama, BH) | news reports | Partly verified | 16 Dec 2026 |
| 16 | Hospital admin allowance by grade; only one of BIP or admin, whichever higher | Lampiran E, Elaun Pentadbiran Hospital; E4-U23 Catatan 2 | Lampiran E | Verified | 16 Dec 2026 |
| 17 | BIPP Sabah, Sarawak, Labuan (`BIPP`) | Lampiran E, E4-U32 | pp. 77–78 | Verified | 16 Dec 2026 |
| 18 | BIPK RM750 for Pegawai Perubatan | Lampiran E, E4-U43 | pp. 100–101 | Verified | 16 Dec 2026 |
| 19 | BISH Kawasan A/B/lain, 50% in quarters within 25 km | Lampiran E, E4-U4 | pp. 25–28 | Verified | 16 Dec 2026 |
| 20 | ETAP rates before 1 Oct 2025 | Lampiran E, E4-U77 | pp. 163–165 | Verified | 16 Dec 2026 |
| 21 | ETAP rates from 1 Oct 2025, all 12 values | KKM Surat Edaran ETAP, 30 Oct 2025 (copy at jknjohor.moh.gov.my/hpsf/wp-content/uploads/2025/10/SE-ETAP-30102025.pdf) | scanned PDF, no text layer | **Partly verified**: effective date and ranges confirmed by Minister's written answer; the second external audit reports all 12 values match the circular. Not re-read here: the file is a scan the app's tools cannot read | 16 Dec 2026 |
| 22 | Houseman flexi RM600 | Lampiran E, Elaun Waktu Bekerja Fleksi | Lampiran E | Verified | 16 Dec 2026 |
| 23 | PKD non-specialist incentive RM250 | Lampiran E, E4-U27 | Lampiran E | Verified | 16 Dec 2026 |
| 24 | Pension = final basic × min(months, 360) / 600 | KWAP/JPA, Panduan Umum Untuk Pesara Kerajaan Malaysia | kwap.gov.my | Verified | 16 Dec 2026 |
| 25 | Gratuity = 7.5% × months × final basic, no 360 cap | same | same | Verified | 16 Dec 2026 |
| 26 | Pension shown only for compulsory or optional retirement with 10+ years; compulsory retirement under 10 years and medical retirement not modelled | Act 227 ss. 10, 12 (optional retirement needs age 40 and 10 years, confirmed by JPA guidelines); s. 10(5)(a) medical | JPA optional retirement guideline | **Partly verified**: Act text for compulsory retirement under 10 years not read | 16 Dec 2026 |
| 27 | Optional retirement age 40+, pension from 55 (appointed on or after 12 Apr 1991) | KWAP guide | same | Verified | 16 Dec 2026 |
| 28 | GCR maximum 180 days from 1 Jan 2023 | JPA Ceraian PP.1.3.1; university circulars citing it | — | Verified (secondary copies of circular) | 16 Dec 2026 |
| 29 | Early GCR up to 90 days, once, counts toward 180 | JPA Ceraian PP.1.3.4 and FAQ | — | Verified (secondary copies) | 16 Dec 2026 |
| 30 | GCR = days / 30 × (final basic + imbuhan tetap) | KWAP guide | same | Verified | 16 Dec 2026 |
| 31 | GCR paid to KWSP-scheme permanent officers | audit; KWAP FAQ | — | Partly verified | 16 Dec 2026 |
| 32 | No GCR on resignation | audit | — | **Unverified** | 16 Dec 2026 |
| 33 | KWSP employee 11%, employer 13% up to RM5,000, 12% above | KWSP mandatory contributions page | kwsp.gov.my | Verified (rates) | 16 Dec 2026 |
| 34 | KWSP wage bands: RM20 to RM5,000, RM100 to RM20,000; above RM20,000 exact percentage rounded up; integer arithmetic | Third Schedule from 1 Oct 2025, Part A | kwsp.gov.my/documents/d/guest/third_schedule_from_-1-october-2025 | Verified: rows 4,980.01–5,000; 5,000.01–5,100; 10,000.01–10,100; 11,800.01–11,900; 19,900.01–20,000; above-20,000 rule | 16 Dec 2026 |
| 35 | Basic + fixed allowances always KWSP wages; each doctor allowance and payslip line classified by the user | JPA comparison of schemes ("emolumen"); KWSP wage definition | UMPSA copy of JPA document | Partly verified; user reconciles with payslip | 16 Dec 2026 |
| 36 | Savings merge into Akaun 55 at 55; contributions after 55 go to Akaun Emas, withdrawable at 60 | malaysia.gov.my, KWSP retirement page | malaysia.gov.my/categories/persaraan/persaraan-pencarum-kwsp | Verified | 16 Dec 2026 |
| 37 | Fixed 2% yearly pension rise no longer applies | Court of Appeal ruling, news reports | — | Partly verified | 16 Dec 2026 |
| 38 | KWSP dividends 2023–2025 (5.50%, 6.30%, 6.15%) | KWSP announcements, news reports | — | Verified | 16 Dec 2026 |

| 39 | Minimum pension RM1,000, raised to RM1,350 by Budget 2027; applied with 300+ months | MOF statement 5 Dec 2026; JPA FAQ (300 months per audit) | mof.gov.my | **Partly verified**: amount and Budget 2027 increase verified; 300-month condition and effective date not read in a circular | 16 Dec 2026 |
| 40 | TPG after promotion by quarter of promotion date: Jan–Mar → 1 Jan, Apr–Jun → 1 Apr, Jul–Sep → 1 Jul, Oct–Dec → 1 Oct, following year | P.U. (A) 1/2012 subreg. 27(1); UTM briefing table; ecentral summary; UPSI guide | registrar.utm.my ROC-JAN-2023.pdf | Partly verified (secondary copies of the regulation) | 16 Dec 2026 |
| 41 | Salary for the day before compulsory retirement paid with the brought-forward PGT | JPA retirement documentation (secondary) | ecentral.my/dokumentasi-persaraan | Partly verified | 16 Dec 2026 |
| 42 | Elaun Tugas Bius is paid to Penolong Pegawai Perubatan, not doctors | Lampiran E | Lampiran E | Verified; not added | 16 Dec 2026 |
| 43 | Locum, elective surgery, pedalaman, wilayah and air-service payments vary by hour, posting or location | Lampiran E entries | Lampiran E | Verified; entered by the user as payslip lines, not hard-coded | 16 Dec 2026 |

| 44 | Resident tax rates YA 2026: 0, 1, 3, 6, 11, 19, 25 (to 400k), 26, 28 (to 2m), 30 | LHDN kadar cukai page; PCB 2027 specification "Current Position" | hasil.gov.my | Verified | 16 Dec 2026 |
| 45 | Resident tax rates YA 2027: 18% (70–100k), 24% (100–150k), 25% (150–400k), 26%, 28% (600k–1m), 30% above 1m; self relief RM12,000 | LHDN PCB 2027 specification, labelled "Proposal", effective YA 2027 | hasil.gov.my | Verified as published proposal | 16 Dec 2026 |
| 46 | KWSP (mandatory + voluntary) relief RM4,000; life insurance / remaining voluntary KWSP RM3,000; RM7,000 total; same split for pensionable civil servants since YA 2023 | LHDN TP1 form 2026 (C11); LHDN relief page | hasil.gov.my/wp-content/uploads/bi-tp1-form-2026-1.pdf | Verified | 16 Dec 2026 |
| 47 | Officers appointed from 1 Jan 2012 retire compulsorily at 60 | Public Service Retirement Age Act 2012 (as commonly summarised) | — | **Partly verified** | 16 Dec 2026 |

| 48 | Other relief caps YA 2026: spouse 4,000; child 2,000; higher-education child 8,000; medical and education insurance 4,000; lifestyle 2,500; sports 1,000; PRS 3,000; SSPN 8,000; SOCSO 350 | LHDN infographic 1 Dec 2026 as reported; TP1 form (medical/education insurance 4,000) | — | Partly verified (secondary reports of LHDN infographic) | 16 Dec 2026 |
| 49 | Rebate RM400 (and RM400 for spouse) when chargeable income ≤ RM35,000 | LHDN rebate page (per starter) | hasil.gov.my/individu/rebat/ | **Unverified** in this review; rarely affects doctors | 16 Dec 2026 |
| 50 | Zakat rebate up to tax payable | LHDN rebate page (per starter) | — | **Unverified** in this review | 16 Dec 2026 |
| 51 | Government pension, gratuity on compulsory retirement, GCR and KWSP withdrawals treated as tax-free | Income Tax Act Schedule 6 (as commonly applied) | — | **Unverified, assumption**: each exemption still to be checked individually | 16 Dec 2026 |
| 52 | YA 2027 relief caps other than self assumed equal to YA 2026 | — | — | Assumption, labelled in app. Budget 2027 also widens the education relief; not modelled | 16 Dec 2026 |

| 53 | KWSP wage composition default: basic, fixed allowances, BIP and BISH count; BIPK excluded | User's Dec 2026 payslip, EPF EE 1,650 (band 14,900.01–15,000). Keraian exclusion would give the same figure; JPA guidance says wages include allowances | payslip | Inferred, user can change | 16 Dec 2026 |

| 54 | Gred Khas VK7–VK2 and Gred Utama VU7–VU2 minimum, maximum, KGT 9%, KGM | MOF Lampiran A, Buku Senarai Perjawatan 2026 | belanjawan.mof.gov.my/pdf/belanjawan2026/sp/LAMPIRAN-A.pdf | Verified (reference only; 9% increment method under PP 2/2024 not verified, not projected) | 16 Dec 2026 |
| 55 | Consultant: Gred Khas/Utama C, or gazetted more than 10 years (assessed by MDAC, appointed by hospital director or programme head), or appointed by the DG. Senior consultant: Gred Khas/Utama B and above. Ten assessment criteria. Procedure not applicable to Gred Khas/Utama C and above | Surat Pekeliling KPK Bil. 24/2022, 22 Nov 2022, paras 6–18 | portal.appshtaa.moh.gov.my (PDF) | Verified | 16 Dec 2026 |
| 56 | Utama/Khas allowances: ITK C 2,500, B 3,050, A 4,000, Turus III 5,000, II 5,100, I 5,200 (from 1 Jan 2026); ITP C 1,300, B 1,600, A 2,000, Turus 2,500; BIP Utama/Khas 3,100. BIPK and BISH eligibility name only P&P and Pelaksana groups | JPA PPSM Elaun Dalam Perkhidmatan, SR.8.1.2, Lampiran A1-1, A14-1, A8, A52, A73 | docs.jpa.gov.my/docs/myppsm/ppsm/sr/elaun-dalam-perkhidmatan/ | Verified (used for Explore gross-from only) | 16 Dec 2026 |
| 57 | Imbuhan Tetap Jawatan Utama (ITJU) | Third-party audit only | — | **Unverified**, not used | 16 Dec 2026 |
| 58 | KPT annual increment 9%: worked example multiplies current salary by 9% (SSM era) | UTM BSM slide (secondary) | registrar.utm.my | Superseded by row 61 | 16 Dec 2026 |
| 59 | UD scheme: UD15 only for gazetted specialists; UD14 or UD15 of outstanding ability may be promoted to a vacant KPT post, UD14 without passing UD15 | PP 1/2024 Lampiran B11-163 paras 10–11 | docs.jpa.gov.my/docs/sspa/PP_SSPA_INDUK_COMBINED.pdf | Verified | 16 Dec 2026 |

| 60 | Promotion timing defaults (UD10 at 2, UD12 at 5, UD13 at 9, UD14 at 12 years) | Third-party audit table; Health Minister (Parliament, 2025, reported by Malaysiakini): UD9 to UD14 in 9 to 12 years | malaysiakini.com/news/751599 | **Assumption**, editable; per-grade timings not verified against a KKM circular | 16 Dec 2026 |

| 61 | Gred Khas: PGT = 9% of current salary (sim. 8: 15,912.20 → 17,344.30); near maximum, gap below KGM gives KGM (sim. 13); promotion into KPT adds 9% of new grade minimum (sim. 9: RM719.10 for VU7) | KKM, Sesi Libat Urus SSPA, "Penambahbaikan Struktur dan Pelarasan Gaji SSPA" slides | moh.gov.my/images/warga/sspa/2._PELARASAN_GAJI_SLU_SSPA_KKM.pdf | Verified (official KKM briefing, not the circular itself) | 16 Dec 2026 |
| 62 | HLP Master's: 48 months sponsorship, full pay and allowances (BIPK, ITK, ITP; BISH by institution), increments and promotion continue; bond 7 years and RM350,000 damages | KKM Garis Panduan Program Kepakaran Sarjana Perubatan Edisi 2025, paras 14, 26, 44, 66, Lampiran A; BPL panduan perjanjian CBBP HLP 2025, Lampiran A | ehlp.moh.gov.my | Verified | 16 Dec 2026 |

| 63 | Education fees relief (self), Master's or doctorate in any field, up to RM7,000 | PwC Malaysian Tax Booklet 2026/2027; secondary summaries of LHDN's YA 2026 list | pwc.com/my | **Partly verified** (secondary) | 16 Dec 2026 |
| 64 | Bond damages prorated after half the bond is served | Second external audit cites JPA MyPPSM SR (Kemudahan Cuti); the page it linked (SR.5.1.8(B)) does not contain this rule. Third audit (16 Dec 2026) cites Lampiran SR.5.1.8(F), printed page 83, with a worked example (RM350,000, 84 months, 60 served gives RM100,000); we have not opened that page | — | **Unverified**: off by default, applied only when the user confirms their agreement says so; reduction by the share of the bond still owed is an assumption | 16 Dec 2026 |
| 65 | Promotion arrears taxed in the year paid | — | — | **Assumption**: LHDN may assess arrears in the year they relate to; labelled in app | 16 Dec 2026 |
| 66 | Promotion between Gred Khas or Utama grades: 9% of the new grade minimum | Extrapolated from KKM simulation 9 (UD14 to VU7) | — | **Assumption**, warned in app | 16 Dec 2026 |
| 67 | First annual salary movement after appointment: 1 Jan / 1 Apr / 1 Jul / 1 Oct of the following year, by appointment quarter | P.U.(A) 1/2012 reg. 27(1) and Second Schedule, as summarised by ANM Perlis FAQ Unit Gaji and the UTM PGT briefing (Mar 2023) | perlis.anm.gov.my FAQ_UNIT_GAJI.pdf; registrar.utm.my ROC-JAN-2023.pdf | **Secondary government and university summaries** of the regulation; regulation text itself not opened | 16 Dec 2026 |
| 68 | KWSP accounts for members under 55: Persaraan 75%, Sejahtera 15%, Fleksibel 10% of new contributions from 11 May 2024; Fleksibel withdrawable any time, minimum RM50 | MyGOV portal, Jenis akaun simpanan KWSP (updated 13 Mar 2026); EPF statement via Bernama | malaysia.gov.my; bernama.com | Verified (government portal); Fleksibel balance is taken only from what the user enters | 16 Dec 2026 |
| 69 | KKM time-based career pathway for medical officers, UD9 to UD14: non-specialist 2 + 3 + 4 + 3 years (12); gazetted specialist 2 + (3 or gazettement, earlier) + 2 + 2 years (9); subject to qualifying service, performance, eligibility and approval; time-based stops at UD14 (UD15 needs a specialist post); applies to permanent and contract officers | Laporan Jawatankuasa Pilihan Khas Kesihatan DR.15/2025 (Aug 2025), pp. 66-67 and para on laluan kerjaya time-based; KKM Bahagian Kesihatan Pergigian, Makluman Laluan Kerjaya (same 2010 KKM scheme, dental officers, effective 1 Jan 2013); KKM career page (9 Mar 2010 announcement); external audit's reading of KKM Lampiran 5 for medical officers | parlimen.gov.my DR15.2025 (file supplied by user); hq.moh.gov.my/ohp gajidanelaun.pdf; moh.gov.my kerjaya | Totals (9 and 12 years), UD14 cap and permanent-plus-contract scope **verified** in DR.15/2025 and KKM dental table. Step intervals for medical officers **secondary**: the KKM medical Lampiran 5 page could not be opened; intervals match the KKM dental officers' table from the same scheme. Older KKM tables add "or subject to vacancy, whichever earlier" and Expert Assessment Panel certification for specialist steps | 17 Dec 2026 |
