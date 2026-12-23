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
├── Connect.tsx    # Connect a product wizard (preview)
├── Console.tsx    # Playbooks, Integrations and Settings pages
├── Inspector.tsx  # 3×3 grid summarising every module on one screen
├── Landing.tsx    # home page with the scripted incident demo
├── Notes.tsx      # field notes list
├── NotFound.tsx   # 404 content
├── Overview.tsx   # main dashboard
├── Pipelines.tsx  # the six recovery stages and each run's progress
├── Workbench.tsx  # three panes
└── connect/       # the wizard's step fields and review step
    ├── Review.tsx      # every answer read back, then the four generated files
    ├── StepFields.tsx  # the fields of steps 1 to 5 and the line under each heading
    └── fields.tsx      # select, radio group and approver list, with inline errors (text inputs use ui/Field)
```

## Files

### Public

- **`Landing.tsx`**: home page with the scripted incident demo; its sections live in [`components/site/landing/`](../components/site/landing/).
- **`Notes.tsx`**: field notes list (`NotesIndex`) and one note (`NotePage`).
- **`AuthPage.tsx`**: sign-in and sign-up forms.
- **`AuthGate.tsx`**: sends signed-in users away from the auth pages.
- **`NotFound.tsx`**: 404 content.

### Signed-in console

- **`Overview.tsx`**: main dashboard: the handover board by stage, the Connect panel, key figures, live pipeline, runs table.
- **`Workbench.tsx`**: three panes: incident list, selected incident, activity timeline.
- **`Pipelines.tsx`**: the six recovery stages and each run's progress.
- **`Agents.tsx`**: the components that do the work, shown by role.
- **`Analytics.tsx`**: `Performance` (recovery timings) and `History` (trends).
- **`Inspector.tsx`**: 3×3 grid summarising every module on one screen.
- **`Connect.tsx`**: the **Connect a product** wizard at `/app/connect`: six steps, each marked Preview, with the draft kept in localStorage. It generates files for review and connects to nothing. Validation and file generation live in [`../connect/`](../connect/).
- **[`connect/`](connect/)**: the wizard's pieces: `StepFields.tsx` (steps 1 to 5), `Review.tsx` (summary and the four generated files) and `fields.tsx` (the select, the radio group and the approver list; text inputs use the shared `Field`).
- **`Console.tsx`**: `Playbooks`, `Integrations` and `Settings` pages.

## How to run / test

- `npm run dev` (from `frontend/`)

---

[↑ Back to top](#top)
