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
├── account.spec.ts  # sign-up, sign-in and the signed-in console screens
├── api-stub.ts      # fake /v1 API responses used by every test
└── landing.spec.ts  # public landing page and its scripted incident demo
```

## Files

- **`api-stub.ts`**: fake `/v1` API responses used by every test.
- **`account.spec.ts`**: sign-up, sign-in and the signed-in console screens.
- **`landing.spec.ts`**: public landing page and its scripted incident demo.

## How to run / test

- All: `npm run test:e2e` (from `frontend/`)
- One file: `npx playwright test e2e/landing.spec.ts`
- Watch it run: `npx playwright test --headed`

---

[↑ Back to top](#top)
