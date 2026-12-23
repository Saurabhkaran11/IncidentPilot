<a id="top"></a>

[🏠 Home](../../README.md) › [backend](../README.md) › **mcp_server**

# backend/mcp_server/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- The read-only MCP server (`incidentpilot-evidence`). These are the agent's **only** tools.
- One server process per investigation, locked to that incident.
- Asking about any other incident returns `RESOURCE_OUT_OF_SCOPE`.
- Nothing here can change AWS or approve anything.

## Structure

```text
mcp_server/
├── __init__.py  # package marker
├── context.py   # RunContext, the trusted incident binding, passed in…
├── server.py    # MCP wiring
└── tools.py     # the tools' logic as plain functions
```

## How it works

```mermaid
flowchart LR
    A["agent"] -->|stdio MCP| S["server.py"]
    C["context.py<br/>RunContext from env vars"] --> S
    S --> T["tools.py<br/>5 read-only tools"]
    T --> G["packages/aws<br/>read only"]
    T --> ST["packages/storage<br/>read only"]
    S -.->|other incident ID| X["RESOURCE_OUT_OF_SCOPE"]
```

### The 5 tools

- `get_incident_context`: the incident and its app.
- `get_error_evidence`: error logs and failed results.
- `get_release_diff`: what changed between the good and bad Lambda versions.
- `get_pending_request_summary`: requests still waiting to be recovered.
- `get_runbook`: the fixed rollback runbook.

## Files

- **`server.py`**: MCP wiring. Loads the tool schemas from `contracts/mcp/evidence-tools.json`. Run with `python -m mcp_server.server`.
- **`tools.py`**: the tools' logic as plain functions. Also called directly by the stub investigator and the tests.
- **`context.py`**: `RunContext`, the trusted incident binding, passed in env vars (never as a tool argument).
- **`__init__.py`**: package marker.

## How to run / test

- `tests/contract/test_mcp_evidence_tools.py`: calls the tools in-process.
- `tests/contract/test_mcp_stdio_roundtrip.py`: talks to a real server subprocess over stdio.

## Related docs

- Tool schemas: [contracts/mcp/evidence-tools.json](../contracts/mcp/evidence-tools.json)
- [Decision 0002: read-only tools](../../docs/decisions/0002-read-only-mcp.md)
- [Build Brief section 12: API and MCP boundaries](../../docs/specs/IncidentPilot-Claude-Build-Brief.md)

---

[↑ Back to top](#top)
