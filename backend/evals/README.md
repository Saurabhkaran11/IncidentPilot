<a id="top"></a>

[🏠 Home](../../README.md) › [backend](../README.md) › **evals**

# backend/evals/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- Measures how well the investigator diagnoses incidents.
- Scenarios were written **before** any prompt tuning.

## Structure

```text
evals/
├── results/      # output reports
├── __init__.py   # package marker
├── cases.py      # the scenarios and their expected outcomes
└── run_evals.py  # runs the cases and writes a report
```

## Files

- **`cases.py`**: the scenarios and their expected outcomes (`EvalCase`).
  <details><summary>Details</summary>

  - Some cases expect **no action**; recommending a rollback there counts as a failure.

  </details>

- **`run_evals.py`**: runs the cases and writes a report.
  <details><summary>Details</summary>

  - Stub: `python evals/run_evals.py --repeats 3`
  - Bedrock: `INCIDENTPILOT_AGENT_MODE=bedrock python evals/run_evals.py --repeats 3`
  - NVIDIA: `INCIDENTPILOT_AGENT_MODE=nvidia NVIDIA_API_KEY=... python evals/run_evals.py --repeats 3`
  - Reports accuracy, action precision, evidence validity, latency and tokens.
  - Against `stub` the numbers only prove the harness works, not model quality.

  </details>

- **`results/`**: output reports (`latest.md`; JSON files are git-ignored).
- **`__init__.py`**: package marker.

## How to run / test

- `../.venv/bin/python evals/run_evals.py --repeats 3` (from `backend/`)

## Related docs

- [Build Brief section 14: evaluation](../../docs/specs/IncidentPilot-Claude-Build-Brief.md)

---

[↑ Back to top](#top)
