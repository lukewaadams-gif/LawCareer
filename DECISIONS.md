# Decision log

| # | Decision | Why |
|---|---|---|
| 1 | Rebuild from scratch (previous prototype removed) | User choice; new spec changes the structure fundamentally |
| 2 | Vite + React + TypeScript + zustand + recharts, single-file build | Runs anywhere as one HTML file (artifact hosting, offline); no backend needed |
| 3 | Simulation in a Web Worker with main-thread fallback | Keeps the UI responsive; works in sandboxes that block workers |
| 4 | Real 2026 dollars internally | Comparable across decades; nominal is a display transform |
| 5 | Recruiting calibrated to NALP shares per school via intercepts | Anchors probabilities to observed outcomes rather than guesses; activity effects only shift relative position |
| 6 | Gaussian copula across categories (ρ = 0.35) | Offers are correlated in reality; independent draws would understate both strong and weak outcomes |
| 7 | Common random numbers across scenarios | Paired comparisons isolate the effect of a decision from simulation noise |
| 8 | Default 2,000 runs; 100 / 1k / 5k / 10k selectable | User choice; balances precision (~1 pt on probabilities) and speed |
| 9 | Admissions displayed as model % and qualitative bands (toggle) | User choice; probabilities from quartile data are uncertain |
| 10 | Evelyn baseline = government environmental (CalPERS) | User choice |
| 11 | Pacifica baseline market; Bay-Area-anchored strategy | User choice; non-Bay options flagged rather than hidden |
| 12 | Law-school housing per school | User choice (family commute vs rent near campus) |
| 13 | UC Davis / USD category splits estimated | Official pages not reachable from the build environment; clearly labeled for replacement |
| 14 | Littler Mendelson modeled below the market scale | Large firm that does not pay the Milbank scale; estimate |
| 15 | Unlikely selections (internships, offers, manual paths) allowed but flagged | The tool is a sandbox; consistency flags make assumptions visible instead of blocking them |
| 16 | No-law counterfactual: policy/program career with modest growth | Earlier draft was too optimistic (~$12M lifetime); toned down to ~$9.5M |
