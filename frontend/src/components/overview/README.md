<a id="top"></a>

[🏠 Home](../../../../README.md) › [frontend](../../../README.md) › [src](../../README.md) › [components](../README.md) › **overview**

# frontend/src/components/overview/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files)

## Purpose

- Pieces of the Overview page.

## Structure

```text
overview/
├── ConnectPanel.tsx   # dismissible prompt to connect a product
├── HandoverBoard.tsx  # incidents by stage, one column per stage
├── KpiCards.tsx       # key figure cards
├── PanelHead.tsx      # shared header for every Overview panel
├── pipelineDetail.ts  # what each pipeline stage shows for one incident, read…
└── stageColumns.ts    # which board column each incident state belongs to
```

## Files

- **`HandoverBoard.tsx`**: incidents by stage. Awaiting approval is the widest column and shows the cause (the investigator's diagnosis summary), the next step and the plan's expiry; on a phone one stage shows at a time with a switch and the neighbouring counts. Empty stages say so and show 0.
- **`stageColumns.ts`**: the stage columns (title, status tone, empty text) and which column each incident state belongs to. Every state belongs to exactly one column, so the counts add up.
- **`ConnectPanel.tsx`**: a prompt to open Connect a product. It shows until the wizard has reached Review or the panel is dismissed; both are remembered per account in localStorage.
- **`KpiCards.tsx`**: key figure cards; clicking one filters the runs table.
- **`PanelHead.tsx`**: shared header for every Overview panel.
- **`pipelineDetail.ts`**: what each pipeline stage shows for one incident, read from its events.

---

[↑ Back to top](#top)
