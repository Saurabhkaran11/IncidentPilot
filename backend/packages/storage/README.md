<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [packages](../README.md) › **storage**

# backend/packages/storage/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- IncidentPilot's own saved data: incidents, operations, approvals, events, receipts, tokens.
- Don't use `sqlite3` or `boto3` for this data anywhere else; go through this package.

## Structure

```text
storage/
├── __init__.py      # package marker
├── interface.py     # ControlPlaneStore, the interface every storage backend…
└── sqlite_store.py  # the SQLite version
```

## Files

- **`interface.py`**: `ControlPlaneStore`, the interface every storage backend implements.
  <details><summary>Details</summary>

  - Important writes take a version check and raise `ConcurrencyConflict` on a clash.

  </details>

- **`sqlite_store.py`**: the SQLite version (default file `data/control_plane.db`).
  <details><summary>Details</summary>

  - Uses WAL mode so the API and the worker can share one file.

  </details>

- **`__init__.py`**: package marker. (A DynamoDB version for hosted mode is planned, not written.)

## How to run / test

- Covered by the whole suite: `../.venv/bin/pytest -q` (from `backend/`)

## Related docs

- [Decision 0006: fixture and live adapters](../../../docs/decisions/0006-fixture-live-adapters.md)

---

[↑ Back to top](#top)
