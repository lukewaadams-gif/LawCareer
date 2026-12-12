# Project specification (summary)

Source: "Career Planner — Law" (32-page specification supplied by the user, December 2026). This file summarizes the scope implemented; the PDF remains the authority.

## Purpose
An interactive, probabilistic planning tool that connects law school admissions → law school performance → recruiting and offers → lifetime career and household finances for Luke and Evelyn, with transparent evidence classification.

## Structure
Four connected workspaces with a persistent profile bar:
1. **Admissions** — January LSAT (GPA locked at 3.51), admission probability (model % or qualitative bands), scholarships, net cost and borrowing for Santa Clara, Santa Clara Tech Edge, UC Law SF, UC Davis and USD; application tracker whose actual decisions and awards override projections.
2. **Law School** — Manual / Neutral / Personalized academic modes; activities with pathway-specific effects; separate 1L and 2L summer selectors; STEM comparison; accessibility curves; first-job distribution; marginal value table.
3. **Job Offers** — ~98 employers, calibrated offer probabilities with ranges, filters and sorting, seeded Generate Offers, offer cards, selection of offers and a primary offer that carries into Outcomes.
4. **Outcomes** — Monte Carlo fan charts, milestones with joint probability, distributions, housing market comparison (13 markets), offer comparison including a no-law counterfactual, probabilistic or manual career paths, trajectory inspector.

Drawers: Scenarios (create, duplicate, rename, delete, presets, import/export, locked assumptions), Evelyn, Household, Economy & AI, Saved comparisons, Research & methodology, Advanced configuration.

Detail levels: Explore / Analyze / Configure. Real 2026 $ or nominal display.

## Decisions taken from the 12 kickoff questions
Rebuild from scratch; full Stage A; ~80+ employers (98 delivered); admissions shown as model % and bands (toggle); Evelyn baseline = government environmental; Tech Edge applied (submitted); law-school housing configurable per school; Pacifica = baseline home market; Bay-Area-anchored location strategy; 2,000 Monte Carlo runs by default; delivery via git branch + private hosted artifact.

## Stages
Stage A (this build): actionable prototype with an end-to-end vertical slice on a foundation for Stages B–D. See ROADMAP.md.
