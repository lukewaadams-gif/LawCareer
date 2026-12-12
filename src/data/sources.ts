// Central research registry. Every important input references one of these by id.
// Classification follows spec §16.

export type EvidenceClass =
  | 'verified-institutional' // official figure published by the institution itself
  | 'verified-external' // official figure from a third party (NALP, ABA, CalHR, employer posting)
  | 'statistical' // derived by this app's statistical model from verified inputs
  | 'research-informed' // assumption informed by research but not directly observed
  | 'illustrative' // placeholder / illustrative assumption with weak evidence
  | 'user'; // user-defined assumption

export const EVIDENCE_LABEL: Record<EvidenceClass, string> = {
  'verified-institutional': 'Verified · institutional',
  'verified-external': 'Verified · external',
  statistical: 'Statistical estimate',
  'research-informed': 'Research-informed assumption',
  illustrative: 'Illustrative assumption',
  user: 'User-defined',
};

export const EVIDENCE_SHORT: Record<EvidenceClass, string> = {
  'verified-institutional': 'VI',
  'verified-external': 'VE',
  statistical: 'SE',
  'research-informed': 'RA',
  illustrative: 'IA',
  user: 'U',
};

export type Confidence = 'high' | 'medium' | 'low';

export interface Source {
  id: string;
  title: string;
  publisher: string;
  url?: string;
  published?: string; // publication date (YYYY-MM or YYYY-MM-DD)
  year?: string; // relevant data year / class year
  scope?: string; // geographic scope
  population?: string; // relevant population
  cls: EvidenceClass;
  confidence: Confidence;
  limitations?: string;
}

export const SOURCES: Source[] = [
  {
    id: 'nalp-scu-2025', title: 'Santa Clara University School of Law — Class of 2025 Summary Report', publisher: 'NALP (supplied by user)',
    published: '2026-07', year: 'Class of 2025', scope: 'National (94% Pacific)', population: '198 graduates', cls: 'verified-external', confidence: 'high',
    limitations: 'Salaries reported for only 78 of 167 employed (47%); salary-reporting bias toward large firms likely. Categories with <5 salaries suppressed.',
  },
  {
    id: 'nalp-uclsf-2025', title: 'UC College of the Law, San Francisco — Class of 2025 Summary Report', publisher: 'NALP (supplied by user)',
    published: '2026-07', year: 'Class of 2025', scope: 'National (94% Pacific)', population: '354 graduates', cls: 'verified-external', confidence: 'high',
    limitations: 'Salaries reported for 230 of 340 employed. Demographic rows redacted in supplied copy.',
  },
  {
    id: 'ucd-2025-web', title: 'UC Davis School of Law — Employment Statistics (Class of 2025)', publisher: 'UC Davis School of Law (via web search snippets)',
    url: 'https://law.ucdavis.edu/career-services/statistics/current-year', published: '2026', year: 'Class of 2025', cls: 'research-informed', confidence: 'low',
    limitations: 'Page could not be fetched from this environment; only headline employment (197 employed, 96.6%) confirmed. Category split is an estimate pending the user supplying the table.',
  },
  {
    id: 'usd-2025-web', title: 'University of San Diego School of Law — Class of 2025 employment statistics', publisher: 'USD School of Law (via web search snippets)',
    url: 'https://www.sandiego.edu/law/careers/employment-statistics/2025.php', published: '2026', year: 'Class of 2025', cls: 'research-informed', confidence: 'low',
    limitations: 'Headline only (236 grads, 99.15% employed or in school, 210 bar-required). Category split estimated.',
  },
  {
    id: 'scu-profile-2026', title: 'Santa Clara Law — Class Profile (entering 2026)', publisher: 'Santa Clara University School of Law',
    url: 'https://law.scu.edu/admissions/class-profile/', published: '2026', year: 'Entering fall 2026', cls: 'verified-institutional', confidence: 'medium',
    limitations: 'Medians verified (161 / 3.52, 3,163 applications). Quartiles and acceptance rate estimated.',
  },
  {
    id: 'ucd-profile-2025', title: 'UC Davis Law — Fall 2025 Entering Class profile', publisher: 'UC Davis School of Law',
    url: 'https://law.ucdavis.edu/jd/student-body-profile', published: '2025', year: 'Entering fall 2025', cls: 'verified-institutional', confidence: 'medium',
    limitations: 'Medians 165 / 3.70; 3,906 applications, 824 offers (21.1%). Quartiles estimated.',
  },
  {
    id: '7sage-uclsf', title: 'UC Law San Francisco admissions statistics', publisher: '7Sage (aggregated ABA 509 data)',
    url: 'https://7sage.com/admissions/schools/uc-law-san-francisco', published: '2026', year: 'Most recent cycle (year not stated)', cls: 'verified-external', confidence: 'low',
    limitations: 'Third-party aggregation; year unconfirmed. Median 162 / 3.73, 27% acceptance.',
  },
  {
    id: 'usd-profile-est', title: 'USD School of Law entering class (estimate)', publisher: 'This application', cls: 'research-informed', confidence: 'low',
    limitations: 'No 2026 USD 509 data retrieved. Values approximate recent cycles; replace with the school 509 report.',
  },
  {
    id: 'scu-tuition-2627', title: '2026-27 Tuition & Student Fees Schedule — Law', publisher: 'Santa Clara University Bursar',
    url: 'https://www.scu.edu/media/offices/bursar/2026-27-Tuition-&-Student-Fees-Schedule-Law---Mar-2026-2.pdf', published: '2026-03', year: '2026-27', cls: 'verified-institutional', confidence: 'high',
    limitations: '$2,350 per unit. Annual total depends on units (86 units required for the JD; app assumes ~28.7/yr).',
  },
  {
    id: 'uclsf-tuition-2627', title: 'Tuition and Fees Schedule 2026-27', publisher: 'UC Law San Francisco',
    url: 'https://www.uclawsf.edu/wp-content/uploads/2026/06/Tuition-and-Fees-Schedule-2026-27_06.15.26.pdf', published: '2026-06', year: '2026-27', cls: 'verified-institutional', confidence: 'high',
    limitations: 'CA resident enrollment fee $54,680 plus ~$1,500 other fees.',
  },
  {
    id: 'ucd-coa-2627', title: 'UC Davis Law — Cost of Attendance 2026-27', publisher: 'UC Davis School of Law',
    url: 'https://law.ucdavis.edu/current/financial-aid/cost-of-attendance.html', published: '2026', year: '2026-27', cls: 'verified-institutional', confidence: 'medium',
    limitations: 'Resident tuition & fees $62,636 (3L table); figures marked as proposed/approved and may change.',
  },
  {
    id: 'usd-tuition-est', title: 'USD Law tuition (estimate)', publisher: 'This application', cls: 'research-informed', confidence: 'low',
    limitations: 'Not retrieved; ~$67k based on recent-year trend. Replace with official figure.',
  },
  {
    id: 'milbank-2026', title: 'Milbank, McDermott raise associate salaries up to $455,000', publisher: 'Bloomberg Law / Above the Law',
    url: 'https://news.bgov.com/us-law-week/milbank-mcdermott-raise-associate-salaries-up-to-435-000', published: '2026-06', year: 'Effective 2026-07-01', scope: 'National market firms', cls: 'verified-external', confidence: 'medium',
    limitations: 'First-year $235k and eighth-year $455k verified; intermediate class years reconstructed (+$10–20k over prior scale). Cravath timing for matching reported as 2027-01-01 by one source.',
  },
  {
    id: 'cravath-bonus-2026', title: 'Cravath year-end and special bonus scale', publisher: 'ABA Journal / TaxProf Blog',
    url: 'https://www.abajournal.com/news/article/cravath-kicks-off-associate-bonus-season-and-other-firms-follow', published: '2026-12', year: '2026', cls: 'verified-external', confidence: 'medium',
    limitations: 'Year-end $15k–$115k by class; special $6k–$25k. Bonuses not guaranteed and hours-contingent.',
  },
  {
    id: 'smc-dda-2026', title: 'San Mateo County District Attorney recruitment flyer', publisher: 'County of San Mateo (hosted by NAPIPA)',
    url: 'https://www.napipa.org/wp-content/uploads/2026/05/SMC-DA-Recruitment-1.pdf', published: '2026-05', year: 'FY 2025-26/26-27', scope: 'San Mateo County', cls: 'verified-external', confidence: 'medium',
    limitations: 'DDA I $123,926–$131,019; DDA II $170,726–$190,902. Confirm against Master Salary Resolution FY 2026-27.',
  },
  {
    id: 'sf-8177-2026', title: 'City & County of San Francisco class 8177 Attorney (Civil/Criminal) postings', publisher: 'City & County of San Francisco',
    url: 'https://careers.sf.gov/', published: '2026-04', year: '2026', scope: 'San Francisco', cls: 'verified-external', confidence: 'medium',
    limitations: '$155,428–$272,350, 16 steps (City Attorney posting, Apr 2026). DA office uses the same class but placement may differ.',
  },
  {
    id: 'alameda-dda', title: 'Alameda County DA — Deputy District Attorney careers page', publisher: 'Alameda County District Attorney',
    url: 'https://da.alamedacountyca.gov/opportunities/deputy-district-attorney/', published: '2026', year: '2026', scope: 'Alameda County', cls: 'verified-external', confidence: 'medium',
    limitations: 'Range $131,518–$283,608 across DDA levels; entry step not separately labeled.',
  },
  {
    id: 'calhr-dag-2026', title: 'CalHR hire-above-minimum authorization & CalCareers DAG postings', publisher: 'CalHR / CalCareers',
    url: 'https://www.calhr.ca.gov/exempt-salary-schedule/', published: '2026-08', year: '2026', scope: 'State of California', cls: 'verified-external', confidence: 'medium',
    limitations: 'Deputy AG range A/B start $8,846/$9,956 per month; DAG III $10,852–$15,325; DAG IV $11,993–$16,096; DAG V $12,659–$16,883.',
  },
  {
    id: 'calhr-es-2026', title: 'CalCareers postings — Environmental Scientist; Senior Environmental Scientist (Specialist)', publisher: 'CalHR / CalCareers',
    url: 'https://calcareers.ca.gov/', published: '2026', year: '2026', scope: 'State of California', cls: 'verified-external', confidence: 'medium',
    limitations: 'ES ranges A/B/C $4,551–$9,787/mo; Senior ES $7,820–$11,269/mo. Bay Area regional/local agencies typically pay more (not verified here).',
  },
  {
    id: 'smuhsd-2026', title: 'San Mateo Union HSD teacher postings (EdJoin)', publisher: 'San Mateo Union High School District',
    url: 'https://www.edjoin.org/', published: '2026', year: '2026-27', scope: 'San Mateo County', cls: 'verified-external', confidence: 'medium',
    limitations: 'Range $84,825–$161,165 plus $2,986 MA/PhD stipend; up to 9 years prior experience credited. Exact step/column table not retrieved.',
  },
  {
    id: 'zillow-user-2026-12', title: 'Zillow for-sale listings, Pacifica / South San Francisco / San Bruno / Daly City / San Francisco', publisher: 'Zillow (screenshots supplied by user)',
    published: '2026-12-12', year: 'Dec 2026', scope: 'North Peninsula & SF', cls: 'verified-external', confidence: 'medium',
    limitations: 'Asking prices of active listings in a $1.1M–$4M filter; not closed sales. Pacifica 3bd/2,340 sqft $1.799M; SSF 4bd/2,310 $1.848M; 4bd/2,117 $1.398M; 5bd/2,300 $1.489M; San Bruno 3bd/1,758 $1.45M; Daly City 5bd/1,730 $1.80M; SF condos 3bd ~1,750–2,050 sqft $1.6–1.7M; SF pins mostly $1.3M–$4M.',
  },
  {
    id: 'housing-est', title: 'Detached 3–4bd, 1,800–2,500 sqft price estimates for other markets', publisher: 'This application', cls: 'research-informed', confidence: 'low',
    limitations: 'Based on general market knowledge of 2025–26 price levels for this home type; not from a verified dataset. Replace with Zillow/Redfin comps per market.',
  },
  {
    id: 'irs-2026', title: '2026 federal tax parameters (One Big Beautiful Bill Act + IRS inflation adjustments)', publisher: 'IRS / Congress',
    url: 'https://www.irs.gov/', published: '2025-10', year: 'Tax year 2026', cls: 'verified-external', confidence: 'medium',
    limitations: 'Brackets, standard deduction ($32,200 MFJ / $16,100 single), CTC $2,200, SALT cap $40,400 with phase-down above $505k MAGI. Future years indexed by inflation; SALT cap reverts to $10k in 2030 under current law.',
  },
  {
    id: 'ftb-2025', title: 'California personal income tax rates (2025 indexed)', publisher: 'California Franchise Tax Board',
    url: 'https://www.ftb.ca.gov/', published: '2025', year: 'Tax year 2025 (used for 2026)', cls: 'verified-external', confidence: 'medium',
    limitations: '2026 brackets not yet retrieved; 2025 thresholds used and indexed. SDI 1.3% with no wage cap.',
  },
  {
    id: 'obbba-loans', title: 'Federal student loan changes for new borrowers (OBBBA, effective 2026-07-01)', publisher: 'U.S. Department of Education / Congress',
    url: 'https://studentaid.gov/', published: '2025-07', year: 'Loans disbursed on/after 2026-07-01', cls: 'verified-external', confidence: 'medium',
    limitations: 'Grad PLUS eliminated for new borrowers; professional students capped at $50,000/yr and $200,000 aggregate Direct Unsubsidized; new borrowers choose tiered Standard (10–25 yrs) or the Repayment Assistance Plan (1–10% of AGI, $50/mo per-dependent reduction, forgiveness at 30 yrs). PSLF retained. 2026-27 interest rate is an assumption.',
  },
  {
    id: 'ssa-2026', title: 'Social Security wage base 2026', publisher: 'Social Security Administration', year: '2026', cls: 'verified-external', confidence: 'high',
    limitations: '$184,500 wage base.',
  },
  {
    id: 'model', title: 'Career Planner — Law statistical model', publisher: 'This application', cls: 'statistical', confidence: 'medium',
    limitations: 'Derived quantities (admission probabilities, employer-level offer probabilities, career transitions). See METHODOLOGY.md. Never observed hiring statistics.',
  },
  {
    id: 'assume', title: 'Modeling assumption', publisher: 'This application', cls: 'research-informed', confidence: 'low',
    limitations: 'Reasonable default chosen for the model. Adjustable in Configure mode.',
  },
  {
    id: 'illus', title: 'Illustrative assumption', publisher: 'This application', cls: 'illustrative', confidence: 'low',
    limitations: 'Weak evidence; treat as a sensitivity knob.',
  },
  {
    id: 'user-spec', title: 'Career Planner — Law project specification (user profile)', publisher: 'Luke Adams', published: '2026-12', cls: 'user', confidence: 'high',
    limitations: 'Personal facts and objectives supplied by the user.',
  },
];

export const SOURCE_BY_ID: Record<string, Source> = Object.fromEntries(SOURCES.map((s) => [s.id, s]));
