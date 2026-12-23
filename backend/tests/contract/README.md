<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [tests](../README.md) › **contract**

# backend/tests/contract/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- Checks the MCP evidence tools against `contracts/mcp/evidence-tools.json`.

## Structure

```text
contract/
├── test_mcp_evidence_tools.py   # calls each tool in-process and validates the output…
└── test_mcp_stdio_roundtrip.py  # starts the real MCP server subprocess and talks to it…
```

## Files

- **`test_mcp_evidence_tools.py`**: calls each tool in-process and validates the output against its schema; checks out-of-scope refusal.
- **`test_mcp_stdio_roundtrip.py`**: starts the real MCP server subprocess and talks to it over stdio (catches broken library upgrades).

## How to run / test

- `../.venv/bin/pytest tests/contract -q` (from `backend/`)

---

[↑ Back to top](#top)
