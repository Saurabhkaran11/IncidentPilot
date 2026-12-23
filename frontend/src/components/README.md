<a id="top"></a>

[🏠 Home](../../../README.md) › [frontend](../../README.md) › [src](../README.md) › **components**

# frontend/src/components/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- Building blocks used by the views.
- Subfolders are grouped by area. Files at this level are shared across areas.

## Structure

```text
components/
├── dashboard/             # metrics and charts
├── incidents/             # pieces of the incidents Workbench
├── overview/              # pieces of the Overview page
├── pipeline/              # recovery pipeline, approvals, runs table, activity feed
├── site/                  # public site
├── ui/                    # generic design-system pieces
├── AppShell.tsx           # sidebar, top bar and operator token control for the…
├── Badge.tsx              # older status badge, kept for screens that still use it
├── CommandPalette.tsx     # search box for pages and incidents
├── DecisionSection.tsx    # section 3, approve or reject the plan
├── DemoPanel.tsx          # guided demo
├── EnvironmentDrawer.tsx  # panel showing fixture vs live mode and active guardrails
├── EvidenceSection.tsx    # section 2, diagnosis and cited evidence
├── Field.tsx              # form field
├── ImpactSection.tsx      # section 1, affected request counts
├── IncidentDetail.tsx     # the selected incident, made of the four sections below
├── IncidentList.tsx       # list of incidents
├── ModeBanner.tsx         # fixture/live banner
├── PageEnter.tsx          # fade-in and focus for public pages
├── ReceiptSection.tsx     # section 4, the recovery receipt
├── refusals.ts            # plain-English text for each refusal code
├── SlideOver.tsx          # right-side panel built on <dialog>
├── Timeline.tsx           # incident event timeline
└── Wordmark.tsx           # the logo
```

## Files

### Subfolders

- **[ui/](ui/)**: generic design-system pieces (button, card, status pill, tables).
- **[pipeline/](pipeline/)**: recovery pipeline, approvals, runs table, activity feed.
- **[overview/](overview/)**: pieces of the Overview page.
- **[incidents/](incidents/)**: pieces of the incidents Workbench.
- **[dashboard/](dashboard/)**: metrics and charts.
- **[site/](site/)**: public site (header, footer, landing demo).

### App frame

- **`AppShell.tsx`**: sidebar, top bar and operator token control for the signed-in console.
- **`CommandPalette.tsx`**: search box for pages and incidents.
- **`EnvironmentDrawer.tsx`**: panel showing fixture vs live mode and active guardrails.
- **`SlideOver.tsx`**: right-side panel built on `<dialog>`.
- **`Wordmark.tsx`**: the logo.
- **`PageEnter.tsx`**: fade-in and focus for public pages.
- **`Field.tsx`**: form field (label, input, hint, error).

### Incident detail sections

- **`IncidentDetail.tsx`**: the selected incident, made of the four sections below.
- **`ImpactSection.tsx`**: section 1, affected request counts.
- **`EvidenceSection.tsx`**: section 2, diagnosis and cited evidence.
- **`DecisionSection.tsx`**: section 3, approve or reject the plan (with idempotency keys).
- **`ReceiptSection.tsx`**: section 4, the recovery receipt. Failed checks are never shown green.
- **`IncidentList.tsx`**: list of incidents.
- **`Timeline.tsx`**: incident event timeline.

### Other

- **`DemoPanel.tsx`**: guided demo: start a run, shows the fault-injection command.
- **`refusals.ts`**: plain-English text for each refusal code (stale plan, expired, ...).
- **`Badge.tsx`**: older status badge, kept for screens that still use it.
- **`ModeBanner.tsx`**: fixture/live banner. **Not imported anywhere** (replaced by `EnvironmentDrawer`); safe to delete.

## How to run / test

- Type check: `npm run typecheck` (from `frontend/`)

---

[↑ Back to top](#top)
