# Methodology

All money is modeled in **real 2026 dollars**. Nominal display multiplies by (1 + mean inflation)^(year − 2026). Nominal debts (student loans, mortgage) are deflated each year by the simulated price index, so inflation erodes them in real terms.

## 1. Admissions (`src/engine/admissions.ts`)
- Effective LSAT = max(August, January) (schools generally consider the highest score; per-school January policy shown in the table).
- Index: z = 0.6·(LSAT − median)/σ_LSAT + 0.4·(GPA − median)/σ_GPA + soft adjustment, with σ = IQR / 1.349 from each school's enrolled 25th/75th percentiles.
- P(admit) = logistic(logit(p₀) + 1.7·z), where p₀ is the chance for an applicant exactly at both medians (school-specific anchor consistent with the acceptance rate). **Range**: anchor ± 0.6 logit and slope 1.3–2.1. Bands: Likely (≥ 70%), Target (40–70%), Reach (15–40%), Unlikely (< 15%).
- Tech Edge: P(SCU admit) × P(Tech Edge | SCU) with a separate, more selective anchor.
- Waitlist share is a heuristic function of the index near the admit boundary.
- Tracker decisions override: accepted/enrolled = 1, rejected/withdrawn = 0, waitlisted = 25% of the prior estimate (assumed conversion).

## 2. Scholarships & cost
- Expected award fraction = maxFrac × logistic(slope·(z − z₀)) of tuition, with an interquartile band. Actual awards entered in the tracker replace projections everywhere.
- Net 3-year cost = tuition (growing at the school's nominal rate, deflated) − scholarship + fees/books/insurance + living cost (rent near school or family commute, per-school setting).
- Financing order: family law-school assistance → savings → federal Direct Unsubsidized (OBBBA: ≤ $50k/yr, ≤ $200k aggregate; no Grad PLUS for new borrowers) → private loans.

## 3. Recruiting (`src/engine/recruiting.ts`)
- **Category access**: for each employer category c, P(at least one offer) = logistic(a_c + b_c·s_c). s_c = z-score of class rank at the time c recruits (BigLaw and large firms: 1L/first-semester grades; others: 2L/final) + pathway-specific activity modifiers + AI-scenario shifts.
- **Calibration**: a_c is solved per school by sequential bisection so that a *neutral* class (rank uniformly distributed), choosing jobs in the order BigLaw → clerkship → large → business → government → mid → public interest → small → other, reproduces the school's observed NALP / ABA first-job distribution. Validated within 2 percentage points in tests.
- **Correlation**: category access draws share a common factor (Gaussian copula, ρ = 0.35) — candidates who do well in one market tend to do well in others.
- **Employer offers**: within an accessed category, K = 1 + Poisson(λ_c·e^{0.4 s}) offers are drawn without replacement from employers weighted by volume × exp(1.4·(s_c + fit − selectivity)) × eligibility. Fit includes Tech Edge × technology relevance, tech coursework, CIPP for privacy, trial advocacy × litigation weight, prior regulatory/political work × regulatory weight, Bay Area ties and the school's Bay Area reach, and 1L summer employer.
- **Eligibility**: patent prosecution requires a technical degree (STEM toggle); lateral-only employers (most tech-company legal departments) get a ×0.04 factor; "STEM preferred" ×0.6.
- **2L summer**: a selected 2L employer yields a return offer with the category's return rate (e.g. BigLaw ~90%).
- **Employer probability** = category access × P(employer among offers). Range combines the category range with a within-category band. Not additive across employers.
- **First job**: the best offer by the user's category preference order (fit/pay tie-break). No offer → "searching" state.

## 4. Careers (`src/data/careers.ts`, `src/engine/life.ts`)
- Semi-Markov career graph for Luke (firms, in-house, government, policy, public interest, clerkship, non-law counterfactual) and Evelyn (government environmental, corporate sustainability, compliance, renewable energy, teaching, PhD/research).
- Each node: base salary by tenure (published scales where available), bonus, equity, hours, pension formula, employer match, layoff hazard, AI exposure, PSLF eligibility, and annual transition hazards with minimum tenure.
- Bar passage on the first attempt: school base rate adjusted by graduation rank; failing delays the first legal job.
- Hours-cap preference doubles hazards toward lower-hour roles while children are young.
- Pensions: CalPERS/county PEPRA and CalSTRS formulas (factor × years × final salary, capped); present value ≈ 15 × annual benefit at retirement.

## 5. Household finance
- Taxes: 2026 federal brackets, standard deduction, CTC, SALT cap with phase-down (reverting to $10k in 2030), FICA with the 2026 wage base; California brackets (2025 thresholds) and SDI. Married filing jointly from the marriage age.
- Spending: current spending ramps to the target lifestyle, scaled by the market's cost-of-living index; lifestyle creep on after-tax income above $250k; childcare and child costs; housing (rent or PITI + maintenance).
- Student loans: tiered Standard (10–25 yrs by balance), RAP (1–10% of AGI less $50/month per dependent), PSLF (forgiveness after 10 years of qualifying employment), or aggressive prepayment.
- Home purchase: earliest at the chosen age, when (down payment + closing + reserve) ≤ liquid assets + remaining family assistance and housing cost ≤ max front-end ratio of gross income.
- Savings waterfall: retirement contributions (401(k)/match) → cash reserve → taxable investments; deficits draw down cash then taxable assets (recorded as shortfall years).
- FI age: first age (≥ 35) when a 3.5% withdrawal from liquid + retirement assets plus pension covers annual expenses and loan payments.

## 6. Economy (`src/engine/economy.ts`)
Two-state recession Markov chain; equity returns (normal, regime-adjusted), bonds, AR(1) inflation, home appreciation and mortgage rates. Stress modes: recession at graduation, lost decade for equities, high inflation 2027–2032. AI scenarios shift recruiting intercepts, boost AI/privacy demand and change layoff/comp dynamics for exposed roles (illustrative).

## 7. Monte Carlo (`src/engine/montecarlo.ts`)
Simulation i always uses streams `streamRng(seed, i, 1)` (economy) and `streamRng(seed, i, 2)` (life), so scenarios, offers and housing markets are compared on identical draws (common random numbers). Outputs: percentile bands (10/25/50/75/90) per year, per-run scalar distributions, milestone frequencies, the joint objective frequency (runs meeting every milestone flagged Joint), first-job and role shares by age, and sample trajectories.

## 8. Milestones
Each milestone is evaluated per run; the joint probability is the share of runs that satisfy all enabled milestones marked Joint (not the product of individual probabilities).
