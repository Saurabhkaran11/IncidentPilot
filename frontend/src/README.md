<a id="top"></a>

[🏠 Home](../../README.md) › [frontend](../README.md) › **src**

# frontend/src/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- All UI code. Routes in `app/` only import from here.

## Structure

```text
src/
├── components/     # building blocks used by the views
├── connect/        # Connect a product: validation, draft storage, generated files
├── content/
├── styles/         # CSS files, loaded in a fixed order
├── views/          # one component per page
├── workbench/      # shared layout and state for the signed-in console
├── api.ts          # the only file that calls the network
├── auth.tsx        # accounts and sessions
├── env.d.ts        # Next.js type references
├── format.ts       # date, duration and label formatting
├── hooks.ts        # polling hooks
├── motion.ts       # shared animation timings
├── routeMatch.ts   # which screen an address names; safe ?next= values
├── router.ts       # URL helpers
├── storageKeys.ts  # localStorage key names
├── styles.css      # base stylesheet
└── types.ts        # TypeScript types for API data, hand-copied from…
```

## How it works

```mermaid
flowchart LR
    V["views/"] --> C["components/"]
    V --> H["hooks.ts<br/>polling"]
    C --> H
    H --> A["api.ts<br/>only network code"]
    A --> T["types.ts"]
    V --> W["workbench/<br/>shared state"]
```

## Files

### Folders

- **[views/](views/)**: one component per page.
- **[components/](components/)**: building blocks used by the views.
- **[connect/](connect/)**: the Connect a product module: step validation, the saved draft and the four generated files. No network code.
- **[workbench/](workbench/)**: shared layout and state for the signed-in console.
- **[styles/](styles/)**: CSS files, loaded in a fixed order.
- **`content/notes.ts`**: text of the field notes articles.

### Files

- **`api.ts`**: **the only file that calls the network.**
  <details><summary>Details</summary>

  - Errors become `ApiError` with the server's `code` (e.g. `STALE_PLAN`).
  - Holds the operator token and creates idempotency keys.

  </details>

- **`types.ts`**: TypeScript types for API data, hand-copied from `backend/contracts/openapi/incidentpilot.openapi.json`.
  <details><summary>Details</summary>

  - Update it when the API changes.

  </details>

- **`hooks.ts`**: polling hooks (`useIncidentList`, `useIncidentStream`, `useEventLog`).
  <details><summary>Details</summary>

  - Polls every 2 s, backs off on errors, stops on final states or hidden tabs.

  </details>

- **`auth.tsx`**: accounts and sessions. **Mock: stored in localStorage.** The backend has no user accounts yet.
- **`router.ts`**: URL helpers (`paths`, `navigate`, `useRoute`) on top of the Next.js router.
- **`routeMatch.ts`**: which screen an address names (`parseRoute`, `isAppRoute`) and which `?next=` values are safe to follow (`safeNext`). No Next.js imports, so the tests load it directly; `router.ts` re-exports it.
- **`format.ts`**: date, duration and label formatting; state colours and names (`STATE_META`).
- **`motion.ts`**: shared animation timings; respects reduced-motion settings.
- **`storageKeys.ts`**: localStorage key names (including the Connect draft and the Overview panel's dismissed flag).
- **`styles.css`**: base stylesheet (global rules and CSS variables).
- **`env.d.ts`**: Next.js type references.

## How to run / test

- Type check: `npm run typecheck` (from `frontend/`)

---

[↑ Back to top](#top)
