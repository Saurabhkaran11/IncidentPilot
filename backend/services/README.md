<a id="top"></a>

[🏠 Home](../../README.md) › [backend](../README.md) › **services**

# backend/services/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- The running processes and two shared helpers.
- Rule: **the API only records decisions, workers do the work, only the executor changes AWS.**

## Structure

```text
services/
├── api/            # FastAPI control API
├── executor/       # the rollback and replay code
├── worker/         # background workers that pick up queued operations
├── __init__.py     # package marker
├── intake.py       # turns a failure event into an incident exactly once
└── transitions.py  # apply_transition, the one helper that moves an…
```

## How it works

```mermaid
flowchart LR
    R["HTTP request"] --> API["api/routes.py"]
    API -->|save decision + queue op| Q[("operations")]
    Q --> L["worker/loop.py"]
    L -->|processing| D["worker/dispatch_worker.py"]
    L -->|investigation| I["worker/investigation_worker.py"]
    L -->|execution| E["executor/rollback_executor.py"]
    D --> IN["intake.py<br/>failure becomes incident"]
    I --> T["transitions.py"]
    E --> T
```

## Files

### Folders

- **[api/](api/)**: FastAPI control API.
- **[worker/](worker/)**: background workers that pick up queued operations.
- **[executor/](executor/)**: the rollback and replay code (the only code that changes AWS).

### Files

- **`intake.py`**: turns a failure event into an incident exactly once (ignores duplicates).
- **`transitions.py`**: `apply_transition`, the one helper that moves an incident between states.
- **`__init__.py`**: package marker.

## How to run / test

- API: `../.venv/bin/python scripts/run_api.py` (from `backend/`)
- Worker: `../.venv/bin/python scripts/run_worker.py` (second terminal)
- Everything over HTTP, no servers needed: `../.venv/bin/python scripts/smoke_api.py`

## Related docs

- [Decision 0005: outbox and queues](../../docs/decisions/0005-outbox-and-queues.md)

---

[↑ Back to top](#top)
