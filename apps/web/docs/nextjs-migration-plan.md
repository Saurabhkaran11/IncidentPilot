# Next.js migration plan (frontend only)

Status: planned, not started. Scope: `apps/web` only. The backend and its tech stack are out of scope and will be decided separately.

## Goal

Move the web app from Vite to Next.js (App Router) **without changing what users see or breaking any test**, so that later work (real accounts, server rendering of each client's data) can build on it.

## Starting point (22 Dec 2026)

- React 19.3, TypeScript 7.0, Vite 8.4, plain CSS (no Tailwind), Motion 15, Recharts 3, lucide-react, Fontsource fonts.
- 10 pages, hand-written hash router in `src/router.ts` (`#/app/incidents`, `#/app/pipelines/:id`, ...).
- API reached through the Vite dev proxy: `/v1` and `/healthz` go to `127.0.0.1:8080`.
- Sign-in is browser-only (`src/auth.tsx`, localStorage).
- Global CSS and fonts imported in `src/main.tsx`.
- Tests: 42 Playwright tests, 88 runs across the desktop (1280x800) and Pixel 7 projects.
- Production build: main JS file 618 kB (193 kB gzip); charts in a separate 447 kB file.

## Version check

- Next.js 16.5.3 (latest at time of writing) supports React ^19, Playwright ^1.51 and Node >= 20.9. The project uses React 19.3, Playwright 1.66 and Node 26: compatible.
- **Open question:** TypeScript 7. Next type-checks during `next build`. If it doesn't work with TS 7, keep `tsc -b` as the type check and turn off Next's own (`typescript.ignoreBuildErrors`), or pin a TypeScript version Next supports. Settle this in Phase 1 before going further.

## Rule for every phase

Every phase must end with: all 88 test runs passing, screenshots of all 10 views in both themes matching the baseline, and no console errors. Each phase is its own commit, so it can be undone.

## Phase 0: Safety net (about half a day)

- Create a `nextjs-migration` branch.
- Record the baseline: bundle sizes, Lighthouse for Overview and Incidents, the full test run, and screenshots.

## Phase 1: Run the existing app inside Next.js, unchanged (1 to 1.5 days)

- Add Next.js with the App Router. The catch-all route `app/[[...slug]]/page.tsx` renders the existing `<App />` as browser-only through `dynamic(() => import(...), { ssr: false })`, as Next's "Migrating from Vite" guide recommends.
- Move the global CSS and font imports into `app/layout.tsx`. Move `MotionConfig` and `AuthProvider` into a browser-side providers component.
- Replace the Vite proxy with `rewrites` in `next.config`: `/v1/:path*` and `/healthz` to `127.0.0.1:8080`.
- Keep hash routing, so URLs, links and tests don't change.
- Point the Playwright config at the Next.js server.
- **Done when:** 88/88 pass with no test edits.

## Phase 2: Real URLs instead of hash links (about 1 day)

- `#/app/incidents` becomes `/app/incidents`, using the Next router.
- A small script turns old `#/...` bookmarks into the new paths.
- Update the `paths` helper. Tests that use it need no change; about 15 test lines with hard-coded paths do.
- Keep focus moving to the page's h1, and page titles updating, on each navigation.
- **Done when:** 88/88 pass, old hash links open the right page, and the back button works.

## Phase 3: One route per page (1.5 to 2 days)

- The app shell becomes `app/(app)/layout.tsx`. Each page gets its own route folder, e.g. `app/(app)/incidents/[[...id]]/page.tsx`.
- Move one page at a time, running its tests after each: Settings, Integrations, Playbooks, AI agents, History, Performance, Pipelines, Incidents, Overview.
- Each page then loads only when opened.
- Remove `src/router.ts` once the last page has moved.
- **Done when:** 88/88 pass and the first download is measurably smaller than the baseline.

## Phase 4: Cleanup and measurement (half a day to 1 day)

- Optional: `next/font` in place of Fontsource, per-page metadata.
- Remove `vite.config.ts`, `index.html` and `src/main.tsx`.
- Compare bundle sizes and Lighthouse with the baseline and record the results.

**Total for Phases 0 to 4: about 5 to 7 working days.**

## Later, once real accounts exist (not part of this plan)

- Server sign-in, a route guard and separate data per client. This depends on the backend decision.
- Fetch the incident list and Overview on the server and stream them in, so the first screen arrives with its data. This is where most of the speed gain comes from.
- Server-render the landing page and field notes for search. The landing page's design is not to be changed without the product owner's OK.

## Risks

| Risk | How it's handled |
|---|---|
| Browser-only code (`localStorage`, `window`) breaks when rendered on the server | Kept browser-only through Phase 3; server rendering waits until real accounts exist. |
| Animations jump when navigating between pages | The shell layout persists between routes; screenshot and focus tests catch regressions. |
| API security model | The API still only accepts calls from the same machine; the Next server proxies from there. Production hosting is decided with the backend. |
| Gradual breakage | One commit per phase, all tests required before moving on. |
| TypeScript 7 support | Checked at the start of Phase 1. |

## Out of scope

The landing page's design, the backend and its tech stack, deploys, and AI model keys.
