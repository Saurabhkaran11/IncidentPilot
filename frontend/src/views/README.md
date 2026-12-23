<a id="top"></a>

[🏠 Home](../../../README.md) › [frontend](../../README.md) › [src](../README.md) › **views**

# frontend/src/views/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- One component per page. Each is rendered by a route in `app/`.

## Structure

```text
views/
├── Agents.tsx     # the components that do the work, shown by role
├── Analytics.tsx  # Performance
├── AuthGate.tsx   # sends signed-in users away from the auth pages
├── AuthPage.tsx   # sign-in and sign-up forms
├── Console.tsx    # Playbooks, Integrations and Settings pages
├── Inspector.tsx  # 3×3 grid summarising every module on one screen
├── Landing.tsx    # home page with the scripted incident demo
├── Notes.tsx      # field notes list
├── NotFound.tsx   # 404 content
├── Overview.tsx   # main dashboard
├── Pipelines.tsx  # the six recovery stages and each run's progress
└── Workbench.tsx  # three panes
```

## Files

### Public

- **`Landing.tsx`**: home page with the scripted incident demo.
- **`Notes.tsx`**: field notes list (`NotesIndex`) and one note (`NotePage`).
- **`AuthPage.tsx`**: sign-in and sign-up forms.
- **`AuthGate.tsx`**: sends signed-in users away from the auth pages.
- **`NotFound.tsx`**: 404 content.

### Signed-in console

- **`Overview.tsx`**: main dashboard: key figures, live pipeline, runs table.
- **`Workbench.tsx`**: three panes: incident list, selected incident, activity timeline.
- **`Pipelines.tsx`**: the six recovery stages and each run's progress.
- **`Agents.tsx`**: the components that do the work, shown by role.
- **`Analytics.tsx`**: `Performance` (recovery timings) and `History` (trends).
- **`Inspector.tsx`**: 3×3 grid summarising every module on one screen.
- **`Console.tsx`**: `Playbooks`, `Integrations` and `Settings` pages.

## How to run / test

- `npm run dev` (from `frontend/`)

---

[↑ Back to top](#top)
