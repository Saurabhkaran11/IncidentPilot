<a id="top"></a>

[🏠 Home](../../../../README.md) › [frontend](../../../README.md) › [src](../../README.md) › [components](../README.md) › **dashboard**

# frontend/src/components/dashboard/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files)

## Purpose

- Metrics and charts (Recharts, loaded only when needed).

## Structure

```text
dashboard/
├── metrics.ts          # works out every figure from the incident list
├── MetricsView.tsx     # history view with numbers, charts and a filterable table
└── OverviewCharts.tsx  # the two charts on the Overview
```

## Files

- **`metrics.ts`**: works out every figure from the incident list. Nothing is sampled or invented.
- **`MetricsView.tsx`**: history view with numbers, charts and a filterable table.
- **`OverviewCharts.tsx`**: the two charts on the Overview (activity, failed trend).

---

[↑ Back to top](#top)
