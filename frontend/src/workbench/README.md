<a id="top"></a>

[🏠 Home](../../../README.md) › [frontend](../../README.md) › [src](../README.md) › **workbench**

# frontend/src/workbench/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- Shared frame and state for every page behind sign-in.

## Structure

```text
workbench/
├── ApiUnreachable.tsx   # shown when the backend API can't be reached
├── context.tsx          # useWorkbench(), shared state
├── enterView.ts         # on page change, resets scroll and moves focus to the…
└── WorkbenchLayout.tsx  # checks sign-in, starts polling, draws the app shell,…
```

## Files

- **`WorkbenchLayout.tsx`**: checks sign-in, starts polling, draws the app shell, preloads other screens.
- **`context.tsx`**: `useWorkbench()`, shared state (incident list, demo run) for screens.
- **`ApiUnreachable.tsx`**: shown when the backend API can't be reached.
- **`enterView.ts`**: on page change, resets scroll and moves focus to the new heading (accessibility).

## How to run / test

- `npm run dev` (from `frontend/`), sign up, then open `/app`

---

[↑ Back to top](#top)
