<a id="top"></a>

[🏠 Home](../../README.md) › [frontend](../README.md) › **e2e**

# frontend/e2e/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- Playwright browser tests. Run with `npm run test:e2e` from `frontend/`.
- They run against the production build and a **stubbed API**, so no backend is needed.

## Structure

```text
e2e/
├── account.spec.ts         # sign-up, sign-in and the signed-in console screens
├── api-stub.ts             # fake /v1 API responses used by every test
├── board.spec.ts           # the Overview handover board and the Connect panel
├── connect-module.spec.ts  # the connect module: validation, drafts and generated files
├── connect.spec.ts         # the Connect a product wizard in the browser
├── design.spec.ts          # design rules: fonts, flat surfaces, no overflow, figure states
└── landing.spec.ts         # public landing page and its scripted incident demo
```

## Files

- **`api-stub.ts`**: fake `/v1` API responses used by every test.
- **`account.spec.ts`**: sign-up, sign-in and the signed-in console screens.
- **`landing.spec.ts`**: public landing page and its scripted incident demo.
- **`board.spec.ts`**: every incident state lands in exactly one column, counts add up, the phone layout, and the Connect panel's show and dismiss rules.
- **`connect.spec.ts`**: the Connect a product wizard end to end: steps, errors, draft, review and downloads.
- **`connect-module.spec.ts`**: the `src/connect/` functions on their own, with no browser page.
- **`design.spec.ts`**: the design rules as checks: Figtree and Instrument Sans, no serif or italic accents, no glass, no uppercase mono labels, weights, no sideways scroll at 320 px, and the investigator is never called a model.

## How to run / test

- All: `npm run test:e2e` (from `frontend/`)
- One file: `npx playwright test e2e/landing.spec.ts`
- Watch it run: `npx playwright test --headed`

---

[↑ Back to top](#top)
