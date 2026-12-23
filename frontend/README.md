<a id="top"></a>

[🏠 Home](../README.md) › **frontend**

# frontend/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- The web console: public landing page, sign-in, and the signed-in incident workbench, including the **Connect a product** wizard (a preview: it generates files for review and connects to nothing).
- Next.js 16 (App Router), React 19, TypeScript. Tailwind utilities for the newer screens, plain CSS for the console shell.
- Fonts: Figtree on the public site and sign-in pages, Instrument Sans in the console, JetBrains Mono for IDs, versions and times.
- Run all commands from this folder.

## Structure

```text
frontend/
├── app/                  # Next.js routes
├── docs/                 # frontend notes, nextjs-migration-plan.md
├── e2e/                  # Playwright browser tests
├── src/                  # the real UI code
├── AGENTS.md             # instructions for AI coding agents
├── next.config.ts        # proxies the API, sets redirects from old URLs
├── package-lock.json
├── package.json          # scripts and dependencies
├── playwright.config.ts  # browser test settings
├── postcss.config.mjs    # PostCSS config
└── tsconfig.json         # TypeScript settings
```

## How it works

```mermaid
flowchart LR
    B["Browser"] --> N["Next.js server<br/>port 5173"]
    N --> R["app/ routes"]
    R --> V["src/views"]
    V --> C["src/components"]
    C --> AP["src/api.ts"]
    AP -->|/v1 proxied| PY["backend API<br/>127.0.0.1:8080"]
```

## Files

### Folders

- **[app/](app/)**: Next.js routes (one folder per URL), layouts and design tokens.
- **[src/](src/)**: the real UI code: views, components, the connect module (validation and generated files), API client, hooks, styles.
- **[e2e/](e2e/)**: Playwright browser tests (landing, account, handover board, design rules, Connect wizard and module).
- **`docs/`**: frontend notes, `nextjs-migration-plan.md` (Vite → Next.js migration, phases and results).
- Generated, git-ignored: `.next/`, `node_modules/`, `dist/`, `cache/`, `test-results/`.

### Files

- **`AGENTS.md`**: instructions for AI coding agents. **Read before editing**: this Next.js version differs from older docs.
  <details><summary>Details</summary>

  - Auto-written by `next dev`; check `node_modules/next/dist/docs/` for the current API.

  </details>

- **`next.config.ts`**: proxies the API, sets redirects from old URLs.
- **`package.json`**: scripts and dependencies.
- **`tsconfig.json`**: TypeScript settings.
- **`playwright.config.ts`**: browser test settings (desktop and Pixel 7, against `next start`).
- **`postcss.config.mjs`**: PostCSS config.
- **`next-env.d.ts`**, **`tsconfig.tsbuildinfo`**: generated, don't edit.

## How to run / test

- Install: `npm install`
- Dev server: `npm run dev` (http://localhost:5173)
  - `/v1` and `/healthz` are proxied to the API on 127.0.0.1:8080, so start the backend too.
- Type check: `npm run typecheck`
- Browser tests: `npm run test:e2e` (uses a stubbed API, no backend needed)
- Production build: `npm run build`, then `npm start`

## Related docs

- [AGENTS.md](AGENTS.md): rules for AI coding agents
- [docs/nextjs-migration-plan.md](docs/nextjs-migration-plan.md)
- [Web console redesign](../docs/web-console-redesign.md)
- [Enterprise redesign spec](../docs/superpowers/specs/2026-12-23-enterprise-redesign-design.md)
- [Connect module](src/connect/README.md): the wizard's validation and generated files

---

[↑ Back to top](#top)
