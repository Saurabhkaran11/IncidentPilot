<a id="top"></a>

[🏠 Home](../../README.md) › [docs](../README.md) › **specs**

# docs/specs/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [Related docs](#related-docs)

## Purpose

- The source specifications the code was built from.
- These are also the **prompting documents** given to Claude to build the project.

## Structure

```text
specs/
├── IncidentPilot-API-Contract.md        # every HTTP endpoint, request/response and error code
├── IncidentPilot-Claude-Build-Brief.md  # the full product and implementation brief
├── IncidentPilot-MCP-Tools.json         # JSON Schemas for the agent's 5 evidence tools
└── START-HERE-Claude.md                 # the starting prompt for an AI coding agent
```

## Files

- **[START-HERE-Claude.md](START-HERE-Claude.md)**: the starting prompt for an AI coding agent. Lists which files to attach and how to begin.
- **[IncidentPilot-Claude-Build-Brief.md](IncidentPilot-Claude-Build-Brief.md)**: the full product and implementation brief.
  <details><summary>Details</summary>

  - Section 5: demo scenario. Section 7: architecture. Section 8: **AI agent behaviour, system prompt and limits**.
  - Sections 9–14: data model, approvals, replay, MCP rules, IAM, evaluation.

  </details>

- **[IncidentPilot-API-Contract.md](IncidentPilot-API-Contract.md)**: every HTTP endpoint, request/response and error code.
  <details><summary>Details</summary>

  - `backend/scripts/export_openapi.py --check` verifies the API matches this file.

  </details>

- **`IncidentPilot-MCP-Tools.json`**: JSON Schemas for the agent's 5 evidence tools.
  <details><summary>Details</summary>

  - Identical copy used by code: `backend/contracts/mcp/evidence-tools.json`. Keep both in sync.

  </details>

## Related docs

- System prompt: `backend/agent/prompt.py` (copied from Build Brief section 8).
- Agent output schema: `backend/agent/schema.py`.
- API: `backend/services/api/routes.py`.

---

[↑ Back to top](#top)
