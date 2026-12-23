<a id="top"></a>

[🏠 Home](../../README.md) › [backend](../README.md) › **contracts**

# backend/contracts/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- Machine-readable contracts the code is checked against.

## Structure

```text
contracts/
├── mcp/
│   └── evidence-tools.json
└── openapi/
    └── incidentpilot.openapi.json
```

## Files

- **`openapi/incidentpilot.openapi.json`**: the API's OpenAPI document.
  <details><summary>Details</summary>

  - Generated from the running app by `scripts/export_openapi.py`; don't edit by hand.
  - CI fails if it drifts from `docs/specs/IncidentPilot-API-Contract.md`.
  - The frontend's `src/types.ts` mirrors it by hand.

  </details>

- **`mcp/evidence-tools.json`**: JSON Schemas for the 5 MCP evidence tools.
  <details><summary>Details</summary>

  - Loaded as-is by `mcp_server/server.py` and the contract tests.
  - Same content as `docs/specs/IncidentPilot-MCP-Tools.json`; keep both in sync.

  </details>

## How to run / test

- Regenerate OpenAPI: `../.venv/bin/python scripts/export_openapi.py` (from `backend/`)

## Related docs

- [API contract](../../docs/specs/IncidentPilot-API-Contract.md)

---

[↑ Back to top](#top)
