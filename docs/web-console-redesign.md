# Web console redesign: audit, plan and backend gaps

Status as of 2026-12-22. This covers the signed-in app under `#/app`. The
landing page and field notes are out of scope for this pass.

No backend route, schema or dependency was changed by this pass. Everything on
the console is computed from the existing API.

| Area from the brief | State |
|---|---|
| Overview command centre (figures, six-stage pipeline, approvals, runs with duration, live activity, period filter, command palette, environment pill) | Built |
| Pipelines (expandable stages with inputs, outputs, events, agent, timing) | Built, read-only |
| Incidents workbench | Existing workbench kept; restyled for both themes. Confidence, related incidents, comments, assignment, assistant and PDF are not built (section 4) |
| AI agents | Built as a read-only status page from real event counts; the Learning agent is shown as "Not built" |
| Playbooks, Integrations | Pages that state what exists today (one playbook, fixed evidence sources); no marketplace or visual builder (section 4) |
| Performance | Built: timings, charts, filters, CSV. Hours saved and cost are not shown (no inputs) |
| Execution history | Built: every event across incidents, searchable |
| Team and access, security and audit, billing and usage | Not built; need server-side identity and metering (section 4) |
| Navigation: grouped sidebar, collapse, breadcrumbs, palette, theme toggle, account menu | Built |
| Workspace switcher, notifications, per-user environment selector | Not built. The environment is fixed when the API starts, and there is one workspace |

## 1. What exists today (audit)

**Backend** (Python, FastAPI, SQLite; `services/api/routes.py`)

| Route | Purpose |
|---|---|
| `GET /healthz`, `GET /v1/capabilities` | Mode (`fixture` or `aws_live`), agent mode, feature flags, registered apps |
| `POST /v1/demo/runs`, `POST /v1/demo/requests`, `GET /v1/demo/requests/{id}` | Demo walkthrough: create a run, send document requests |
| `POST /v1/incidents`, `GET /v1/incidents`, `GET /v1/incidents/{id}` | Incident intake, list, detail |
| `POST /v1/incidents/{id}/investigations` | Re-run the investigation |
| `GET /v1/incidents/{id}/events` | Append-only event log, cursor by sequence |
| `GET /v1/incidents/{id}/evidence/{evidence_id}` | One evidence record |
| `GET /v1/incidents/{id}/plans/{plan_id}` | Recovery plan with digest and server-written confirmation |
| `POST /v1/incidents/{id}/decisions` | Approve or reject a plan |
| `GET /v1/operations/{id}`, `GET /v1/incidents/{id}/receipt` | Execution status and the recovery receipt |

- Event types: `incident.detected`, `investigation.started`,
  `investigation.completed`, `plan.created`, `decision.recorded`,
  `execution.started`, `execution.reconciled`, `replay.started`,
  `request.reconciled`, `receipt.created`.
- The investigator reads evidence through an MCP server with five read-only
  tools: `get_incident_context`, `get_error_evidence`, `get_release_diff`,
  `get_pending_request_summary` and `get_runbook`. In `stub` mode it is
  rules-based and calls no language model.
- There is one playbook (Lambda alias rollback with bounded replay). One
  operator identity is shared by every account. There is no WebSocket or
  SSE: the web app polls.

**Frontend** (`apps/web`): React 19, Next.js 16 (App Router with route groups for
marketing, auth and the workbench, rendered in the browser for now), TypeScript (strict), plain CSS custom properties,
Motion, Recharts and Lucide. Real URLs (`/app/incidents/<id>`); old `#/`
links redirect. See `apps/web/docs/nextjs-migration-plan.md`. Accounts live
in browser storage only. Playwright end-to-end tests run against a stubbed
API (`e2e/api-stub.ts`).

## 2. Decisions for this pass

- **Keep plain CSS and the token system.** Every colour already lives in
  `:root`, so a dark theme is one scoped token override. Moving to Tailwind
  and shadcn/ui would rewrite about 3,000 lines of working CSS with no gain
  someone can see.
- **No new dependencies.** Recharts already covers the charts (ECharts would
  duplicate it). Read-only workflow diagrams are plain markup. React Flow and
  GSAP become worth adding only when an editable playbook builder exists,
  and that needs backend support first (section 4).
- **Dark "midnight" is the default theme** for the signed-in app, with a
  light theme kept and a toggle stored in the browser. Glass (translucent
  fill plus blur) is limited to the top bar, the sidebar and the drawers.
- **Every number is computed from API data.** Where the product brief asks
  for something the backend cannot supply, the page says so instead of
  showing a made-up value.

## 3. Phases

### P0: design system and core experience (this pass)

1. Dark and light token sets scoped to `.app`, plus a theme toggle.
2. Collapsible sidebar grouped into Workspace and Analytics, with
   breadcrumbs, search, the environment pill, the theme toggle and the
   account menu in the top bar. All existing routes are kept.
3. **Overview as a command centre:**
   - metrics computed from incidents and their events (total, recovered,
     awaiting approval, failed recoveries, median time to recovery, approval
     wait, execution success rate, active playbooks, capability health);
   - the six-stage pipeline;
   - pending approvals;
   - a live activity feed;
   - recent runs with their durations;
   - a period filter (all time, 24 hours, 7 days, 30 days, by last update).
     It narrows the history (figures, runs, activity) and never what is
     waiting for a person or where each incident is now.
4. **Pipelines page:** one incident's six stages as expandable nodes. Each
   node shows its events, inputs and outputs, duration, the component
   responsible and any errors, with a link to the action in the workbench.
5. **AI agents page:** the components that do the work today (dispatcher,
   investigator, planner, executor, verifier), each with real run counts,
   tools, permissions and durations. Stages with no component are labelled
   "Not built".
6. **Performance page:** time-to-recovery and approval-wait figures plus the
   existing metrics view (charts, filters, CSV).
7. **Execution history:** every event across incidents, searchable and
   filterable. It doubles as the audit trail.
8. Motion tied to real state:
   - amber pulse on a stage that waits for a person;
   - moving connector on a running stage;
   - green fill on verified stages;
   - all of it off under reduced motion.

### P1 to P3: need backend work first

See section 4. Nothing in this list is shown in the UI as if it worked.

## 4. Features that need backend development

| Feature from the brief | What is missing |
|---|---|
| Integration marketplace (Datadog, PagerDuty, Slack, GitHub and others) | Connector framework, OAuth and API-key storage, webhook verification, a sync and health model. Today evidence sources are fixed at start-up. |
| Visual playbook builder (publish, versions, test runs) | A playbook model and storage, a runtime that executes arbitrary graphs, versioning. Today the one playbook is code. |
| Conversational assistant grounded in evidence | An LLM endpoint with retrieval over evidence records. Blocked in this environment until an NVIDIA NIM key is configured; stub mode calls no model. |
| Comments, assignments, collaboration | Users, a comment model and notifications on the server |
| Per-person audit ("approved by") | Real user identities on the server; today one shared operator |
| Team & access, RBAC, SSO/SAML, SCIM | Multi-tenant identity and authorization |
| Billing and usage metering | Plans, metering, invoices |
| Token use and cost per agent | Model usage accounting (none in stub mode) |
| Engineering hours saved and recovery cost | Needs agreed inputs, e.g. cost per hour and baseline manual time |
| Real-time push | SSE or WebSocket stream of incident events |
| PDF reports | Server-side rendering of the receipt; the Markdown receipt exists today |
| Predictive detection, knowledge graph, cross-incident learning | Data pipeline and models |

## 5. Verification

- `npx tsc -b` and `npm run build`.
- The full Playwright suite (desktop 1280×800 and Pixel 7), with new tests
  for each new page.
- Contrast, measured two ways:
  - from the tokens, composited over the real backgrounds (text 4.5:1, UI
    borders and fills 3:1), for midnight and light;
  - from the rendered page: every visible text node on 13 routes in each theme,
    with its computed colour against its effective background. This is text
    only, at desktop width, in the state each page loads in. Hover, focus,
    open dialogs and error states were not swept.
- Page overflow at 412px on all 13 routes (no horizontal scroll, and the
  document is exactly one screen tall).
- Screenshots at desktop and phone widths, in both themes.

## 6. Defects found while verifying, and the fixes

| Defect | Cause | Fix |
|---|---|---|
| Top bar ran 171px past a phone screen on a pipeline detail URL | The breadcrumb ended in a long incident id, and a flex item will not shrink below its content without `min-width: 0` | Trail may shrink and only its last crumb truncates; on phones it stops at the page name because the run card shows the id |
| A blank scrollable strip below the app (the document was 2,390px tall in a 915px shell) | The screen-reader-only labels are absolutely positioned with no positioned ancestor, so the page's own scroller could not clip them | `.app` is the containing block and clips (`overflow: clip`); the page behind takes the theme canvas |
| Midnight links measured about 3.5:1 and white-on-blue hover 4.2:1 | One blue token served as both text and fill | Split: bright blue for text, rings and borders; a deeper blue for fills under white text, darker on hover |
| Field borders measured 1.5 to 1.7:1 | Used the decorative hairline | Selects and search fields use the control border (3.4:1 in midnight, 3.3:1 in light) |
| Text in a locked runner step measured 3.4 to 3.9:1 | The step was faded with `opacity: .55` | Muted text colour (7:1); the lock icon and disabled buttons still mark it as locked |

The last row was found only by the rendered sweep; the token arithmetic had
passed.
