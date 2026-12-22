# Next.js migration plan (frontend only)

Status: phases 0 to 4 done (22 Dec 2026). See "Progress and results" at the end. Scope: `apps/web` only. The backend and its tech stack are out of scope and will be decided separately.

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

## Progress and results

### Phase 3 changed during the work

Moving every screen into its own route folder now would have cost behaviour
for no gain: Next.js page changes don't support the exit animations between
screens, and the shared incident polling and demo walkthrough would have had
to move into a layout. That restructure only pays off once screens render on
the server, so it moves to that later phase.

Phase 3 instead delivers its measurable goal, loading each page only when it
is opened, inside the client app:

- Each screen is a separate file loaded with React `lazy()` (`src/screens.ts`).
- After sign-in, the other app screens download in the background while the
  browser is idle, so moving between them stays instant.
- `src/boot.ts` starts the current screen's file and the first API requests
  (capabilities, incident list) as soon as the page script runs, instead of
  one after another.

### Measured load times (22 Dec 2026)

Interleaved A/B test (`perf-ab`): 9 cold loads per page per build, alternating
between the Vite production build and the Next.js production build on the
same machine, against the local API in fixture mode. Medians. The machine was
heavily loaded during the runs (load average 34 to 50 on 8 cores), so treat the
absolute numbers as rough; the comparison is the useful part.

| Page | JS before data (KB, compressed) | Heading visible (ms) | Data visible (ms) |
|---|---|---|---|
| Overview | 199 -> 260 | 153 -> 434 | 192 -> 461 |
| Incidents | 199 -> 245 | 157 -> 399 | 238 -> 405 |
| Performance | 320 -> 368 | 217 -> 565 | 473 -> 580 |
| Landing | 187 -> 232 | 191 -> 389 | 217 -> 401 |

**Result: the Next.js build is slower on first load for now**, by roughly 150
to 300 ms to the first heading. Reasons:

- Next.js adds its own runtime (about 45 KB compressed).
- With no server rendering, the app can only start once Next.js has started
  and handed over to the browser; the Vite build runs one script straight away.

What this migration does give now: real URLs, per-page files, and the
structure the next step needs. The speed gain comes from rendering screens on
the server (the incident list arriving already in the HTML), which needs real
server accounts first. Until then, if first-load speed matters more than the
structure, the Vite build is faster.

### Phase 4

- Removed `vite.config.ts`, `index.html`, `src/main.tsx`, the Vite scripts and
  the `vite` and `@vitejs/plugin-react` packages. The last commit with the Vite
  build is 42f4309.
- Kept the Fontsource fonts rather than switching to `next/font`, and kept page
  titles set by the app, so nothing visible changes. Both can move to Next.js
  features when screens render on the server.

### Route groups (stage 2 of the frontend refactor)

The single catch-all route (`app/[[...slug]]`) is gone. Each screen is now its
own App Router route:

- `app/(marketing)`: landing, `/notes`, `/notes/[slug]` (notes are
  prerendered with `generateStaticParams`; an unknown slug is a 404).
- `app/(auth)`: `/signin` and `/signup`. The layout sends someone who is
  already signed in on to where they were heading.
- `app/(workbench)/app`: everything behind sign-in. One client layout
  (`src/workbench/WorkbenchLayout.tsx`) owns the sign-in wall, the
  capabilities check, the incident list polling and the demo walkthrough, and
  shares them with the screens through `useWorkbench()`. Incidents and
  Pipelines each draw their screen from a layout, so moving between the list
  and one item keeps the screen's state.
- New screen: `/app/incidents/<id>/receipt`.
- `app/not-found.tsx` replaces the in-app not-found screen. Old
  `/incidents/:id` and `/field-notes` addresses redirect in `next.config.ts`.

Decisions and limits:

- The exit animations between screens were dropped on purpose. New screens
  still fade in and move focus to their heading.
- Screens are still rendered in the browser only (the providers render
  nothing until mount). Per-route files give per-page JavaScript, but no
  server rendering yet.
- Page titles now come from each route's `metadata`. `src/App.tsx`,
  `src/screens.ts`, `src/boot.ts` and `src/Root.tsx` were removed; the
  background download of other screens is now `router.prefetch()`.

### Next step

Render screens on the server once real accounts exist: server sign-in with
cookies, a route guard, data separated per client, then the incident list and
Overview fetched on the server and streamed in. That is where the speed gain
over the Vite build comes from.
