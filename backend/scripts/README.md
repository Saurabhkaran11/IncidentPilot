<a id="top"></a>

[🏠 Home](../../README.md) › [backend](../README.md) › **scripts**

# backend/scripts/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [Related docs](#related-docs)

## Purpose

- Command-line tools. Run them from `backend/`, e.g. `../.venv/bin/python scripts/run_api.py`.
- Add `INCIDENTPILOT_MODE=aws_live` in front to use real AWS instead of fixture mode.

## Structure

```text
scripts/
├── __init__.py              # package marker
├── deploy_demo_workload.py  # after cdk deploy, publishes real versions G and B,…
├── export_openapi.py        # writes contracts/openapi/incidentpilot.openapi.json…
├── inject_fault.py          # owner-only way to break the demo
├── run_api.py               # starts the API on 127.0.0.1:8080
├── run_fixture_demo.py      # the whole demo end to end, offline, with step-by-step…
├── run_worker.py            # starts the background worker
├── seed_fixture.py          # registers the demo app and versions G and B, points…
└── smoke_api.py             # drives the whole product through the real HTTP API,…
```

## How it works

```mermaid
flowchart LR
    SEED["seed_fixture.py"] --> API["run_api.py"]
    API --> WK["run_worker.py"]
    WK --> FAULT["inject_fault.py<br/>break it"]
    FAULT --> UI["recover in the UI"]
    DEP["deploy_demo_workload.py<br/>live AWS only"] -.-> SEED
```

## Files

### Run the app

- **`run_api.py`**: starts the API on 127.0.0.1:8080. In live mode, prints a 30-minute operator token.
- **`run_worker.py`**: starts the background worker. Run it next to `run_api.py`.

### Demo and testing

- **`run_fixture_demo.py`**: the whole demo end to end, offline, with step-by-step output. `--reset` starts fresh.
- **`smoke_api.py`**: drives the whole product through the real HTTP API, the way the UI does.
- **`seed_fixture.py`**: registers the demo app and versions G and B, points the alias at G. The API also does this on first start.
- **`inject_fault.py`**: **owner-only** way to break the demo (points the alias at bad version B). There is no HTTP endpoint for this, on purpose.

### Deploy and contracts

- **`deploy_demo_workload.py`**: after `cdk deploy`, publishes real versions G and B, canary-tests G and writes the real numbers into `demo/manifests/`.
- **`export_openapi.py`**: writes `contracts/openapi/incidentpilot.openapi.json` and checks it against the API contract. `--check` is used in CI.
- **`__init__.py`**: package marker.

## Related docs

- [infra/README.md](../../infra/README.md)

---

[↑ Back to top](#top)
