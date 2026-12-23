<a id="top"></a>

[🏠 Home](../../../../README.md) › [frontend](../../../README.md) › [src](../../README.md) › [components](../README.md) › **pipeline**

# frontend/src/components/pipeline/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files)

## Purpose

- The recovery pipeline: stages, approvals, runs and live activity.

## Structure

```text
pipeline/
├── ActivityFeed.tsx     # newest events across all incidents
├── Approvals.tsx        # pending approvals list and the approval drawer
├── derive.ts            # figures computed from incidents and events
├── PipelineRunner.tsx   # runs the guided demo pipeline
├── PipelineStepper.tsx  # the stage-by-stage progress display
├── RunsTable.tsx        # table of runs with stage progress and event details
└── stages.ts            # the six pipeline stages and which stage each incident…
```

## Files

- **`stages.ts`**: the six pipeline stages and which stage each incident is in.
- **`derive.ts`**: figures computed from incidents and events (means, percentiles, trends). Returns null when there's no data.
- **`PipelineStepper.tsx`**: the stage-by-stage progress display.
- **`PipelineRunner.tsx`**: runs the guided demo pipeline.
- **`Approvals.tsx`**: pending approvals list and the approval drawer.
- **`RunsTable.tsx`**: table of runs with stage progress and event details.
- **`ActivityFeed.tsx`**: newest events across all incidents; announces new ones to screen readers.

---

[↑ Back to top](#top)
