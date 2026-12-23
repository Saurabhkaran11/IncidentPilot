<a id="top"></a>

[🏠 Home](../../../README.md) › [frontend](../../README.md) › [src](../README.md) › **styles**

# frontend/src/styles/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [Related docs](#related-docs)

## Purpose

- CSS files. Plain CSS with custom properties, no framework.
- Design tokens live in `app/styles/tokens.css`; don't add new colours here.
- Console surfaces are flat: no blur, glow or gradient (`e2e/design.spec.ts` checks this).

## Structure

```text
styles/
├── app.css        # signed-in app shell and shared console styles
├── connect.css    # Connect a product wizard
├── incidents.css  # incidents Workbench layout
├── index.ts       # imports every stylesheet in a fixed order
├── overview.css   # Overview page layout
└── ui.css         # styles for components/ui
```

## Files

- **`index.ts`**: imports every stylesheet **in a fixed order**. Keep the order; add new sheets here.
  <details><summary>Details</summary>

  - Components must not import CSS themselves.

  </details>

- **`ui.css`**: styles for `components/ui`.
- **`app.css`**: signed-in app shell and shared console styles.
- **`overview.css`**: Overview page layout.
- **`incidents.css`**: incidents Workbench layout.
- **`connect.css`**: the Connect a product wizard: flat surfaces, plain borders.

## Related docs

- Design tokens: [app/styles/tokens.css](../../app/styles/tokens.css)

---

[↑ Back to top](#top)
