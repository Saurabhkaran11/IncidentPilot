<a id="top"></a>

[🏠 Home](../../README.md) › [frontend](../README.md) › **app**

# frontend/app/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- Next.js App Router: each folder is a URL.
- Route files are thin. They set the page title and render a view from `src/views/`.
- Folders in `(brackets)` are route groups: they share a layout but are **not** part of the URL.

## Structure

```text
app/
├── (auth)/                         # sign-in pages (not in the URL)
│   ├── signin/                     # /signin
│   │   └── page.tsx
│   ├── signup/                     # /signup
│   │   └── page.tsx
│   ├── layout.tsx                  # redirects signed-in users
│   └── template.tsx                # page fade-in
├── (marketing)/                    # public pages (not in the URL)
│   ├── notes/                      # /notes
│   │   ├── [slug]/                 # /notes/<slug>
│   │   │   └── page.tsx
│   │   └── page.tsx
│   ├── page.tsx                    # /  landing page
│   └── template.tsx                # page fade-in
├── (workbench)/                    # signed-in console (not in the URL)
│   └── app/                        # /app
│       ├── agents/                 # /app/agents
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── connect/                # /app/connect  Connect a product wizard
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── history/                # /app/history
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── incidents/              # /app/incidents  Workbench
│       │   ├── [id]/               # /app/incidents/<id>
│       │   │   ├── receipt/        # printable receipt
│       │   │   │   ├── page.tsx
│       │   │   │   └── screen.tsx
│       │   │   └── page.tsx
│       │   ├── layout.tsx          # keeps Workbench mounted
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── inspector/              # /app/inspector
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── integrations/           # /app/integrations
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── performance/            # /app/performance
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── pipelines/              # /app/pipelines
│       │   ├── [id]/               # /app/pipelines/<id>
│       │   │   └── page.tsx
│       │   ├── layout.tsx          # keeps Pipelines mounted
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── playbooks/              # /app/playbooks
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── settings/               # /app/settings
│       │   ├── page.tsx
│       │   └── screen.tsx
│       ├── layout.tsx              # WorkbenchLayout: sign-in check, polling
│       ├── page.tsx                # /app  Overview
│       └── screen.tsx
├── styles/                         # design tokens
│   └── tokens.css
├── layout.tsx                      # root HTML layout, fonts, global CSS
├── not-found.tsx                   # 404 page
└── providers.tsx                   # providers every route shares
```

## How it works

```mermaid
flowchart TD
    ROOT["layout.tsx + providers.tsx"] --> MK["(marketing)<br/>/ and /notes"]
    ROOT --> AU["(auth)<br/>/signin, /signup"]
    ROOT --> WB["(workbench)/app<br/>WorkbenchLayout: sign-in check, polling"]
    WB --> OV["/app: Overview"]
    WB --> CN["/app/connect: Connect a product"]
    WB --> IN["/app/incidents/[id]: Workbench"]
    WB --> PL["/app/pipelines/[id]: Pipelines"]
    WB --> OT["agents, history, performance,<br/>inspector, playbooks, integrations, settings"]
```

## Files

### Top-level files

- **`layout.tsx`**: root HTML layout, fonts, global CSS.
- **`providers.tsx`**: providers every route shares (auth, router bridge); starts early API calls.
- **`not-found.tsx`**: 404 page.
- **`styles/tokens.css`**: design tokens (colours, spacing, fonts). The single source of truth for the look.
- **`layout.tsx`** loads Figtree (public site and sign-in), Instrument Sans (console) and JetBrains Mono (IDs, versions, times) with `next/font`.

### (marketing): public pages

- `/` → `(marketing)/page.tsx` → `Landing` view.
- `/notes` → field notes list. `/notes/[slug]` → one note.
- `template.tsx`: fades every public page in.

### (auth): sign-in and sign-up

- `/signin`, `/signup` → `AuthPage` view.
- `layout.tsx`: redirects people who are already signed in.
- `template.tsx`: page fade-in.

### (workbench)/app: signed-in console

- Each folder has `page.tsx` (title) and usually `screen.tsx` (renders the view).
- `/app` → Overview (the handover board by stage).
- `/app/connect` → Connect a product wizard (preview): generates setup files for review and connects to nothing.
- `/app/incidents` and `/app/incidents/[id]` → Workbench (shared `layout.tsx` keeps it mounted).
- `/app/incidents/[id]/receipt` → printable recovery receipt.
- `/app/pipelines` and `/app/pipelines/[id]` → Pipelines.
- `/app/agents`, `/app/history`, `/app/performance`, `/app/inspector` → those views.
- `/app/playbooks`, `/app/integrations`, `/app/settings` → `Console` view pages.
- `app/layout.tsx`: wraps everything in `WorkbenchLayout` (sign-in check, polling, app shell).

## How to run / test

- `npm run dev` (from `frontend/`), then open http://localhost:5173

---

[↑ Back to top](#top)
