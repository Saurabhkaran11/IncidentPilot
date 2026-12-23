<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [services](../README.md) › **worker**

# backend/services/worker/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- Background workers that pick up queued operations.
- Locally they all run in one process: `python scripts/run_worker.py`.
- Operation types: `processing`, `investigation`, `execution`.

## Structure

```text
worker/
├── __init__.py              # package marker
├── dispatch_worker.py       # handles processing
├── investigation_worker.py  # handles investigation
└── loop.py                  # the local loop that runs every operation type
```

## Files

- **`loop.py`**: the local loop that runs every operation type (hands `execution` to the executor).
  <details><summary>Details</summary>

  - Run only **one** loop per SQLite file, or work can be processed twice.

  </details>

- **`dispatch_worker.py`**: handles `processing`. Calls the demo Lambda and turns failures into incidents.
- **`investigation_worker.py`**: handles `investigation`. Runs the agent, saves the diagnosis, builds a plan (or no action).
- **`__init__.py`**: package marker.

## How to run / test

- Start: `../.venv/bin/python scripts/run_worker.py` (from `backend/`, next to the API)

## Related docs

- [Decision 0005: outbox and queues](../../../docs/decisions/0005-outbox-and-queues.md)

---

[↑ Back to top](#top)
