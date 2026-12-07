// Research source registry. Every significant input in the model points at one or more of these ids.
// Retrieval note: the build environment could not open school websites directly (network policy blocked the
// hosts), so most figures were gathered through web-search summaries of the documents listed here. Each entry
// records how directly the figure was observed so the Data & Methodology module can show it.

export type Evidence =
  | 'institutional' // verified institutional data (school disclosures, employer pay scales)
  | 'government' // verified government data (IRS, BLS, OPM, FSA, CalPERS)
  | 'market' // verified external market data (published firm scales, surveys)
  | 'inferred' // statistically inferred estimate (derived/combined from data above)
  | 'research' // research-informed assumption
  | 'illustrative' // illustrative assumption (weak evidence; wide bands)
  | 'user'; // user-defined

export type Confidence = 'high' | 'medium' | 'low';

export interface Source {
  id: string;
  title: string;
  publisher: string;
  url: string;
  date: string; // publication or retrieval date
  evidence: Evidence;
  population?: string;
  method?: string;
  retrieval: 'search-summary' | 'direct' | 'general-knowledge';
}

export const EVIDENCE_LABEL: Record<Evidence, string> = {
  institutional: 'Verified institutional data',
  government: 'Verified government data',
  market: 'Verified external market data',
  inferred: 'Statistically inferred estimate',
  research: 'Research-informed assumption',
  illustrative: 'Illustrative assumption',
  user: 'User-defined assumption',
};

export const SOURCES: Source[] = [
  { id: 'scu-nalp-2025', title: 'Santa Clara University School of Law Class of 2025 Summary Report (NALP)', publisher: 'Santa Clara Law', url: 'https://law.scu.edu/media/school-of-law/documents/ocm/90512_usantaclara_summary2025.pdf', date: '2026', evidence: 'institutional', population: '198 JD graduates, Class of 2025', method: 'NALP employment survey ~10 months after graduation', retrieval: 'search-summary' },
  { id: 'scu-aba-2024', title: 'Santa Clara University ABA Employment Summary for 2024 Graduates', publisher: 'Santa Clara Law / ABA', url: 'https://law.scu.edu/media/school-of-law/documents/ocm/EQSummary-144-05-02-2025-8-22-34.pdf', date: '2025-05-02', evidence: 'institutional', population: 'Class of 2024', method: 'ABA Standard 509 employment questionnaire', retrieval: 'search-summary' },
  { id: 'scu-secondary', title: 'Secondary tabulations of Santa Clara ABA data (JD Docket, LawHub/LST, heyfuturelawyer, sharperstatements, TLS wiki)', publisher: 'Various', url: 'https://app.lawhub.org/schools/santaclara/snapshot', date: '2026', evidence: 'inferred', method: 'Third-party re-tabulation of ABA reports; sources disagree by 1–3 points on several measures', retrieval: 'search-summary' },
  { id: 'scu-509', title: 'Santa Clara Law Standard 509 Information Report (2025)', publisher: 'Santa Clara Law / ABA', url: 'https://law.scu.edu/media/school-of-law/documents/ocm/final-509-report.pdf', date: '2025-12', evidence: 'institutional', population: 'Fall 2025 entering class', retrieval: 'search-summary' },
  { id: 'scu-tuition', title: 'Santa Clara 2026-27 Tuition & Student Fees Schedule — Law ($2,350 per unit)', publisher: 'Santa Clara University Bursar', url: 'https://www.scu.edu/media/offices/bursar/2026-27-Tuition-&-Student-Fees-Schedule-Law---Mar-2026-2.pdf', date: '2026-03', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'scu-techedge-2025', title: "Santa Clara Law's 2024 Tech Edge J.D. Class Attains 100% Employment", publisher: 'Santa Clara Law', url: 'https://law.scu.edu/news-events/news/2025/santa-clara-laws-2024-tech-edge-jd-class-attains-100-employment.html', date: '2025-05', evidence: 'institutional', population: '32 Tech Edge graduates (Class of 2024) vs 88% school-wide', method: 'School press release; small cohort; selection effects not controlled', retrieval: 'search-summary' },
  { id: 'techedge-marquette', title: 'How Santa Clara Law\'s "Tech Edge JD" Program Improves Employment Outcomes', publisher: 'Marquette Intellectual Property & Innovation Law Review', url: 'https://scholarship.law.marquette.edu/cgi/viewcontent.cgi?article=1032&context=ipilr', date: '2023', evidence: 'research', method: 'Program-affiliated authors; descriptive outcomes', retrieval: 'search-summary' },
  { id: 'scu-bulletin', title: 'Santa Clara Law Student Bulletin – Academic Policies (Grade Curve and Normalization; Class Rank)', publisher: 'Santa Clara Law', url: 'https://law.scu.edu/?p=492890', date: '2026', evidence: 'institutional', method: 'Section headings found; curve parameters not retrieved', retrieval: 'search-summary' },
  { id: 'ucsf-numbers', title: 'UC Law by the Numbers', publisher: 'UC Law San Francisco', url: 'https://www.uclawsf.edu/2026/09/14/uc-law-by-the-numbers/', date: '2026-09-14', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'ucsf-biglaw-2025', title: 'UC Law SF Among Top 25 Law Schools for Launching Grads into Big Law (121 of 366, Class of 2024)', publisher: 'UC Law San Francisco', url: 'https://www.uclawsf.edu/2025/05/08/uc-law-sf-among-top-25-law-schools-for-launching-grads-into-big-law/', date: '2025-05-08', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'ucsf-secondary', title: 'Secondary tabulations of UC Law SF ABA data (sharperstatements, LSD.law, LawHub, heyfuturelawyer)', publisher: 'Various', url: 'https://app.lawhub.org/schools/hastings', date: '2026', evidence: 'inferred', retrieval: 'search-summary' },
  { id: 'ucsf-coa', title: 'UC Law SF JD Cost of Attendance (resident fees $55,922; non-resident $65,477)', publisher: 'UC Law San Francisco', url: 'https://uclawsf.edu/admissions/jd-cost-of-attendance/', date: '2026', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'ucsf-509', title: 'UC Law SF Standard 509 Information Report 2025', publisher: 'UC Law San Francisco / ABA', url: 'https://www.uclawsf.edu/wp-content/uploads/2025/12/Std509InfoReport_2025.pdf', date: '2025-12', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'ucsf-regs', title: 'UC Law SF Academic Regulations', publisher: 'UC Law San Francisco', url: 'https://www.uclawsf.edu/home/aba-required-disclosures/academic-regulations/', date: '2026', evidence: 'institutional', method: 'Curve parameters not retrieved', retrieval: 'search-summary' },
  { id: 'uc-509s', title: '2025 Standard 509 reports and class profiles: Berkeley, UCLA, UC Irvine, UC Davis', publisher: 'Schools / LSD.law', url: 'https://law.ucla.edu/sites/default/files/PDFs/Admissions/ABA_Standard_509_Report_2025-v2.pdf', date: '2025-12', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'uc-employment', title: 'Class of 2025 employment pages: UC Davis (96.6% FTLT BPR/JDA), UCI, UCLA, Berkeley (≈58% NLJ500, Class of 2024)', publisher: 'Schools', url: 'https://law.ucdavis.edu/career-services/statistics/current-year', date: '2026', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'davis-grading', title: 'UC Davis Law School Regulations — first-year grades average 3.3 ± 0.05', publisher: 'UC Davis School of Law', url: 'https://facultyblog.law.ucdavis.edu/registrar/files/Law-School-Regulations-Grading-Description.pdf', date: '2018+', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'milbank-2026', title: 'Milbank, McDermott Raise Associate Salaries (first-year $235,000 to $455,000, effective July 1, 2026)', publisher: 'Bloomberg Law / Above the Law', url: 'https://abovethelaw.com/2026/06/alert-milbank-does-it-again-associate-salaries-are-going-up/', date: '2026-06', evidence: 'market', retrieval: 'search-summary' },
  { id: 'cravath-bonus', title: 'Cravath year-end bonuses $15,000–$115,000 by class year', publisher: 'ABA Journal', url: 'https://www.abajournal.com/news/article/cravath-kicks-off-associate-bonus-season-and-other-firms-follow', date: '2025-11', evidence: 'market', retrieval: 'search-summary' },
  { id: 'calbar-2025', title: 'July 2025 California Bar Exam results (first-time ABA CA grads ≈83–84%; overall first-time 69.7%)', publisher: 'ABA Journal / State Bar of California', url: 'https://www.abajournal.com/news/article/six-law-schools-hit-perfect-pass-rates-for-july-california-bar-exam', date: '2025-11', evidence: 'government', retrieval: 'search-summary' },
  { id: 'obbba-loans', title: 'Key Changes to Federal Student Loans Made in the One Big Beautiful Bill Act (Grad PLUS ends 7/1/2026; professional limits $50k/yr, $200k aggregate; RAP)', publisher: 'Harvard Student Financial Services; NPR', url: 'https://sfs.harvard.edu/changes-federal-student-loans', date: '2025-07', evidence: 'government', retrieval: 'search-summary' },
  { id: 'fsa-rates-2627', title: 'Interest Rates for Direct Loans First Disbursed 7/1/2026–6/30/2027 (grad unsubsidized 8.07%; fee 1.057%)', publisher: 'Federal Student Aid (GENERAL-26-33); TICAS', url: 'https://fsapartners.ed.gov/knowledge-center/library/electronic-announcements/2026-06-04/interest-rates-federal-direct-loans-first-disbursed-between-july-1-2026-and-june-30-2027', date: '2026-06-04', evidence: 'government', retrieval: 'search-summary' },
  { id: 'irs-2026', title: 'IRS releases tax inflation adjustments for tax year 2026 (incl. OBBBA amendments)', publisher: 'IRS', url: 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill', date: '2025-10-09', evidence: 'government', retrieval: 'search-summary' },
  { id: 'ftb-2026', title: 'California 2026 Form 540 tax table / rate schedules', publisher: 'California Franchise Tax Board', url: 'https://www.ftb.ca.gov/forms/2026/2026-540-taxtable.pdf', date: '2026', evidence: 'government', method: 'Thresholds not retrieved; model uses 2024 schedule indexed ~3%/yr (inferred)', retrieval: 'search-summary' },
  { id: 'ssa-2026', title: '2026 Social Security wage base $184,500', publisher: 'SSA (via Thomson Reuters summary)', url: 'https://www.thomsonreuters.com/en-us/help/ultratax-cs/1040/processing/tax-projection-wrksheets.html', date: '2025-10', evidence: 'government', retrieval: 'search-summary' },
  { id: 'calpers-pepra', title: 'PEPRA explained: 2% at 62, max 2.5% at 67; members pay ≥ half of normal cost', publisher: 'CalPERS', url: 'https://news.calpers.ca.gov/pepra-explained-addressing-the-top-questions-from-members/', date: '2025', evidence: 'government', retrieval: 'search-summary' },
  { id: 'calpers-limit', title: 'CalPERS PEPRA compensation limit 2026 $159,733', publisher: 'CalPERS (via district payroll page)', url: 'https://www.vusd.org/departments/business-services/business-functions/payroll/retirement-services/calpers', date: '2026', evidence: 'government', retrieval: 'search-summary' },
  { id: 'sunnyvale-pay', title: 'City of Sunnyvale salary table (Administrative Analyst $95,310–$121,642, eff. 7/7/24)', publisher: 'City of Sunnyvale', url: 'https://sunnyvale.ca.gov/home/showpublisheddocument/3200/638646811272000000', date: '2024-10-27', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'scc-da', title: 'County of Santa Clara Attorney I–IV (District Attorney) posting $143,499–$150,696', publisher: 'County of Santa Clara', url: 'https://www.goinhouse.com/jobs/586905978-attorney-i-ii-iii-iv-at-county-of-santa-clara', date: '2026-08-30', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'ca-dag', title: 'CalCareers Deputy Attorney General III/IV postings ($10,852–$16,096/month)', publisher: 'California DOJ / CalHR', url: 'https://calcareers.ca.gov/CalHrPublic/Jobs/JobPosting.aspx?JobControlId=539347', date: '2026', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'sf-dca', title: 'San Francisco Deputy City Attorney (8177) 16-step scale $155,428–$272,350', publisher: 'City and County of San Francisco', url: 'https://jobs.smartrecruiters.com/cityandcountyofsanfrancisco1/3743990005698457', date: '2026', evidence: 'institutional', retrieval: 'search-summary' },
  { id: 'opm-2026-sf', title: 'OPM 2026 General Schedule, San Jose–San Francisco–Oakland locality 46.34% (GS-11 $93,358; GS-12 $111,896; GS-13 $133,060; cap $197,200)', publisher: 'U.S. Office of Personnel Management', url: 'https://www.opm.gov/policy-data-oversight/pay-leave/salaries-wages/salary-tables/26Tables/html/SF.aspx', date: '2026-01', evidence: 'government', retrieval: 'search-summary' },
  { id: 'barkergilmore-sf', title: 'BarkerGilmore 2026 San Francisco In-House Counsel Compensation Report (GC median TC ≈$1.57M; managing counsel ≈$516k)', publisher: 'BarkerGilmore / Hunt Scanlon', url: 'https://huntscanlon.com/barkergilmore-releases-2026-los-angeles-and-san-francisco-in-house-counsel-compensation-reports/', date: '2026', evidence: 'market', population: 'Mostly larger companies; skews senior', retrieval: 'search-summary' },
  { id: 'levels-legal', title: 'Levels.fyi Legal compensation, SF Bay Area (median TC ≈$271k; IQR $220k–$350k)', publisher: 'Levels.fyi', url: 'https://www.levels.fyi/t/legal/locations/san-francisco-bay-area', date: '2026-07-31', evidence: 'market', method: 'Self-reported; skews to large tech', retrieval: 'search-summary' },
  { id: 'iapp-2025', title: 'IAPP Salary and Jobs Report 2025-26: Privacy, AI Governance and Digital Responsibility', publisher: 'IAPP', url: 'https://iapp.org/resources/article/salary-survey', date: '2025-08', evidence: 'market', method: 'Global survey; tech-sector legal/compliance median ≈$205k; AI-gov legal avg base ≈$190k; CPO avg base ≈$280k', retrieval: 'search-summary' },
  { id: 'bls-envsci-sj', title: 'BLS OEWS 2024: Environmental scientists, San Jose–Sunnyvale–Santa Clara (median ≈$99,750; P10 $74k; P90 $185k)', publisher: 'BLS via O*NET', url: 'https://www.onetonline.org/link/localwages/19-2041.02?st=CA', date: '2025', evidence: 'government', retrieval: 'search-summary' },
  { id: 'payscale-sust', title: 'Payscale: Sustainability Manager (avg $108k) and Director (avg $137k), San Francisco', publisher: 'Payscale', url: 'https://www.payscale.com/research/US/Job=Sustainability_Manager/Salary/cc8821d0/San-Francisco-CA', date: '2026', evidence: 'market', method: 'Self-reported base salaries; differs sharply from Salary.com', retrieval: 'search-summary' },
  { id: 'gr-pay', title: 'Government affairs compensation (Salary.com CA director median $238.8k; postings: Supermicro $135–160k; Anduril director $191–253k)', publisher: 'Salary.com / job postings', url: 'https://www.salary.com/research/salary/alternate/government-relations-director-salary/ca', date: '2024–2026', evidence: 'market', retrieval: 'search-summary' },
  { id: 'car-oct-2026', title: 'C.A.R. October 2026 sales: Bay Area median $1,375,000 (+5.8% YoY); CA $886,760', publisher: 'California Association of REALTORS', url: 'https://www.morningstar.com/news/pr-newswire/20261117la00400/california-home-sales-fall-to-nearly-three-year-low-car-reports', date: '2026-11-17', evidence: 'market', retrieval: 'search-summary' },
  { id: 'sccaor-oct-2026', title: 'SCCAOR: San Jose single-family median $1,575,000 (Oct 2026)', publisher: 'Santa Clara County Association of REALTORS', url: 'https://www.nbcbayarea.com/news/local/housing-prices-rise-bay-area/4100779/?amp=1', date: '2026-11', evidence: 'market', retrieval: 'search-summary' },
  { id: 'nalp-attrition', title: 'NALP Foundation Update on Associate Attrition (19% overall attrition 2025; 83% of departures within 5 years)', publisher: 'NALP Foundation via ABA Journal', url: 'https://www.abajournal.com/news/article/associates-continue-to-leave-firms-within-five-years-of-hire-report-says', date: '2026', evidence: 'market', retrieval: 'search-summary' },
  { id: 'childcare-ndcp', title: 'National Database of Childcare Prices: Santa Clara County center infant care ≈$27,411 (2022)', publisher: 'U.S. Department of Labor (via county summaries)', url: 'https://portal-plainchildcare.pages.dev/county/santa-clara-county-ca', date: '2022 data', evidence: 'government', retrieval: 'search-summary' },
  { id: 'irs-401k-2026', title: '2026 contribution limits: 401(k)/403(b)/457(b) $24,500; IRA $7,500; catch-up 60–63 $11,250', publisher: 'IRS', url: 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill', date: '2025-11', evidence: 'government', retrieval: 'general-knowledge' },
  { id: 'ss-fairness', title: 'Social Security Fairness Act (2025) repealed WEP and GPO', publisher: 'SSA', url: 'https://www.ssa.gov/benefits/retirement/social-security-fairness-act.html', date: '2025-01', evidence: 'government', retrieval: 'general-knowledge' },
  { id: 'state-taxes', title: 'State/local income tax schedules (PA 3.07%; Philadelphia resident wage tax ≈3.74%; NY + NYC; DC)', publisher: 'State revenue departments', url: 'https://www.revenue.pa.gov/', date: '2024–2026', evidence: 'government', method: 'From general knowledge of 2024–25 schedules; verify before relying', retrieval: 'general-knowledge' },
  { id: 'model-assumption', title: 'Model construction assumption (see Methodology)', publisher: 'This application', url: '#methodology', date: '2026-12', evidence: 'research', retrieval: 'general-knowledge' },
];

export const sourceById = (id: string) => SOURCES.find((s) => s.id === id);
