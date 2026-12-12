# CLAUDE.md — working notes for AI assistants

Career Planner — Law: a client-side React/TypeScript economic sandbox for Luke Adams (law school applicant, 2027 entry) and his partner Evelyn. See PROJECT_SPEC.md for scope, METHODOLOGY.md for the models and RESEARCH.md for every data source.

## Commands
- `npm install` — dependencies
- `npm run dev` — local dev server (Vite)
- `npm run build` — `tsc --noEmit` + single-file build to `dist/index.html` (open directly, no server needed)
- `npm test` — vitest engine tests (`tests/engine.test.ts`), including the 8 spec acceptance tests

## Layout
- `src/data/` — datasets with source ids: `schools.ts`, `employers.ts`, `careers.ts`, `locations.ts`, `tax.ts`, `sources.ts` (registry + evidence classes)
- `src/engine/` — pure, deterministic model code (no React): `admissions`, `recruiting`, `life`, `economy`, `finance`, `montecarlo`, `rng`, `presets`, `defaults`, `types`, `worker`
- `src/state/` — zustand store (persisted to localStorage key `career-planner-law-v1`), job runner (inline Web Worker, main-thread fallback)
- `src/ui/` — shared components and recharts wrappers; `src/workspaces/` — the four workspaces; `src/drawers/` — side drawers

## Rules
- Every new numeric input must reference a source id in `src/data/sources.ts` and carry an evidence class. Never present an estimate as verified.
- Money in the engine is **real 2026 dollars**; nominal display is a UI transform (`useMoney`).
- Engine code must stay deterministic for a given `sim.seed` (use `streamRng(seed, sim, stream)`; never `Math.random` in `src/engine`).
- Keep the recruiting calibration test passing (neutral class reproduces NALP shares within 2 points) after changing employers, slopes or activity effects.
- Ranks use the convention "top X%": 1 = strongest, 100 = bottom.
- Bump the persisted store key, or extend `deepDefaults`, when changing the `Scenario` shape.
