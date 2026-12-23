<a id="top"></a>

[🏠 Home](../../README.md) › [backend](../README.md) › **demo**

# backend/demo/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- The demo application that IncidentPilot watches, breaks (on purpose) and recovers.

## Structure

```text
demo/
├── manifests/                                   # trusted config for the demo app
│   ├── document-alias-rollback-v1.runbook.json
│   ├── document-demo.app.json
│   └── document-demo.deployments.json
├── workload/
│   ├── __init__.py
│   └── processor.py
└── __init__.py                                  # package markers
```

## How it works

```mermaid
flowchart LR
    AL["alias: live"] -->|normal| G["version G<br/>RESULTS_TABLE = expected"]
    AL -.->|after inject_fault.py| B["version B<br/>RESULTS_TABLE = quarantine"]
    G --> T1[("results table")]
    B --> T2[("quarantine table<br/>AccessDenied")]
```

## Files

- **`workload/processor.py`**: the demo Lambda handler.
  <details><summary>Details</summary>

  - This exact file is deployed to AWS (live mode) and run in-process (fixture mode).
  - Writes one result row per request to the table named in `RESULTS_TABLE`.
  - Version **G** (good) uses the right table; version **B** (bad) uses the wrong one.

  </details>

- **[manifests/](manifests/)**: trusted config for the demo app (app, versions, runbook).
- **`__init__.py`**, **`workload/__init__.py`**: package markers.

## How to run / test

- Break the demo (owner only): `../.venv/bin/python scripts/inject_fault.py` (from `backend/`)
- Full walkthrough: `../.venv/bin/python scripts/run_fixture_demo.py --reset`

---

[↑ Back to top](#top)
