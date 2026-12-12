# Testing

Run `npm test` (vitest). `npm run build` also type-checks the whole project.

## Engine tests (`tests/engine.test.ts`) — 16 passing
| Test | What it checks |
|---|---|
| **Acceptance 1** | January LSAT 162 → 168 raises admission probability and expected scholarship, lowers borrowing; GPA unchanged |
| Admission validity | All probabilities in [0, 1]; ranges bracket the central estimate |
| Decision override | Tracker accepted/rejected decisions override projections |
| Calibration | Neutral class reproduces each school's NALP category shares within 2 points (SCU, UC Law SF, UC Davis, USD) |
| **Acceptance 2** | Top 50% → top 10% at Santa Clara improves category access, internship access and employer offers |
| **Acceptance 3** | Law review, Tech Edge, a technology internship and networking raise technology-pathway probabilities |
| **Acceptance 4** | STEM changes patent/IP access but not prosecution access |
| Tax | Monotonic and plausible effective rates |
| Loans | Amortization reaches zero |
| Reproducibility | Same seed → identical results |
| Accounting | Net worth equals the sum of balances each year |
| **Acceptance 5** | Midsize firm, BigLaw and San Mateo DA paths produce distinct, internally consistent outcomes |
| **Acceptance 6** | Evelyn corporate sustainability → teaching changes income and pension |
| **Acceptance 7** | Down-payment assistance $0 → $500k raises homeownership probability in every market |
| **Acceptance 8** | Joint objective probability is a valid frequency (≤ each component) |
| Extreme inputs | Extreme assumptions produce finite results |

## UI check
A Playwright script opens the built `dist/index.html`, visits every workspace at all three detail levels, generates offers, runs offer and housing comparisons and opens every drawer, failing on console errors. Last run: 0 errors.

## Diagnostics at default settings (2,000 runs, seed 20270101)
- Admission at LSAT 166: Santa Clara ~92%, Tech Edge ~67%, UC Law SF ~61%, UC Davis ~41%, USD ~68%.
- First job (Tech Edge, personalized ranks): BigLaw ~25%, not employed ~12%.
- Joint objective probability ~49–51%; median retirement net worth ~$11M real; median purchase age 36; P(Pacifica home by 38) ~75%.
- Main simulation: ~0.4–0.5 s for 2,000 runs.

## Known limitations
- UC Davis and USD category splits, USD tuition/quartiles and most non-Pacifica/SF home prices are estimates (see RESEARCH.md).
- Employer-level probabilities depend on assumed hiring volumes and selectivity offsets.
- Firms on the same lockstep scale produce identical financial projections.
- When opened from a local file, browsers may block the background worker; the simulation then runs on the main thread (brief UI pause).
- Nominal display uses mean inflation, not each run's realized price path.
