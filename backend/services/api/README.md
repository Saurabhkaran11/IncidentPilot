<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [services](../README.md) › **api**

# backend/services/api/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- The HTTP control API. Implements [the API contract](../../../docs/specs/IncidentPilot-API-Contract.md).
- Listens on 127.0.0.1 only. Start it with `python scripts/run_api.py`.

## Structure

```text
api/
├── __init__.py          # package marker
├── auth.py              # operator login
├── config.py            # settings
├── idempotency.py       # Idempotency-Key handling
├── main.py              # creates the FastAPI app, picks the store and gateway,…
├── receipt_markdown.py  # renders a recovery receipt as Markdown
├── routes.py            # every HTTP endpoint
└── schemas.py           # request and response models
```

## Files

- **`main.py`**: creates the FastAPI app, picks the store and gateway, seeds fixture data on startup.
- **`routes.py`**: every HTTP endpoint (incidents, events, evidence, plan, decision, operations, receipts, demo).
  <details><summary>Details</summary>

  - Routes save the decision, queue the work and return 202.

  </details>

- **`schemas.py`**: request and response models.
  <details><summary>Details</summary>

  - Unknown fields are rejected (422).
  - Never accepts ARNs, table names, commands or URLs.

  </details>

- **`auth.py`**: operator login.
  <details><summary>Details</summary>

  - Fixture mode: fixed dev user, loopback only.
  - Live mode: 30-minute token printed once to the terminal at startup.

  </details>

- **`idempotency.py`**: `Idempotency-Key` handling.
  <details><summary>Details</summary>

  - Same key and same body: returns the original response.
  - Same key and different body: 409.

  </details>

- **`config.py`**: settings; the one place that chooses fixture vs live.
- **`receipt_markdown.py`**: renders a recovery receipt as Markdown.
- **`__init__.py`**: package marker.

## How to run / test

- Start: `../.venv/bin/python scripts/run_api.py` (from `backend/`), then open http://127.0.0.1:8080/docs
- Check routes match the contract: `../.venv/bin/python scripts/export_openapi.py --check`
- End-to-end over HTTP: `../.venv/bin/python scripts/smoke_api.py`

## Related docs

- [API contract](../../../docs/specs/IncidentPilot-API-Contract.md)
- [Decision 0009: local operator auth](../../../docs/decisions/0009-local-operator-auth.md)

---

[↑ Back to top](#top)
