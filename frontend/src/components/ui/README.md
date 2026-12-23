<a id="top"></a>

[🏠 Home](../../../../README.md) › [frontend](../../../README.md) › [src](../../README.md) › [components](../README.md) › **ui**

# frontend/src/components/ui/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files)

## Purpose

- Generic, reusable UI pieces. No API calls here.

## Structure

```text
ui/
├── ApprovalCard.tsx  # approve/reject card with change diff and expiry countdown
├── Button.tsx        # Button and ButtonLink
├── Card.tsx          # white panel with optional header
├── CopyId.tsx        # shortened ID with a copy button
├── DataState.tsx     # pending, stale and unavailable figures, each drawn differently
├── cx.ts             # joins CSS class names
├── DiffRow.tsx       # one change shown as from → to
├── FilterPills.tsx   # toggle buttons with counts to filter a list
├── KpiStrip.tsx      # row of key figures
├── PageHeader.tsx    # page title, subtitle and actions
├── ReceiptTable.tsx  # fixed-layout table for IDs, outcomes and times
├── RefusalRow.tsx    # shows why an action was refused or stopped
└── StatusPill.tsx    # coloured status label
```

## Files

- **`Button.tsx`**: `Button` and `ButtonLink` (primary, secondary, danger; loading state).
- **`Card.tsx`**: white panel with optional header.
- **`StatusPill.tsx`**: coloured status label (amber = needs a person, red = failed, blue = running, green = recovered).
- **`ApprovalCard.tsx`**: approve/reject card with change diff and expiry countdown.
- **`DiffRow.tsx`**: one change shown as `from → to`.
- **`KpiStrip.tsx`**: row of key figures; shows a dash when there's no data.
- **`FilterPills.tsx`**: toggle buttons with counts to filter a list.
- **`PageHeader.tsx`**: page title, subtitle and actions.
- **`ReceiptTable.tsx`**: fixed-layout table for IDs, outcomes and times.
- **`RefusalRow.tsx`**: shows why an action was refused or stopped.
- **`CopyId.tsx`**: shortened ID with a copy button.
- **`DataState.tsx`**: the three ways a figure can be missing: pending (spinner, "Loading"), stale ("Updated <time>, refreshing") and unavailable ("Not available" with the reason). None looks like a real zero.
- **`cx.ts`**: joins CSS class names.

---

[↑ Back to top](#top)
