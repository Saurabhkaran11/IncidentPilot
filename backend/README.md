<a id="top"></a>

[🏠 Home](../README.md) › **backend**

# backend/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- All Python code: API, workers, executor, AI investigator, evidence tools.
- `pyproject.toml` lives here, so **run every backend command from this folder**.

## Structure

```text
backend/
├── agent/          # the AI investigator
├── contracts/      # OpenAPI and MCP tool JSON schemas
├── demo/           # the demo Lambda being monitored and recovered, plus…
├── evals/          # evaluation harness for the investigator
├── mcp_server/     # the 5 read-only evidence tools the agent is allowed to use
├── packages/       # shared libraries
├── scripts/        # command-line tools
├── services/       # the running processes
├── tests/          # pytest suite
└── pyproject.toml  # dependencies
```

## How it works

```mermaid
flowchart LR
    UI["frontend<br/>web console"] -->|HTTP /v1| API["services/api<br/>saves decision, queues work"]
    API --> DB[("packages/storage<br/>SQLite")]
    DB --> W["services/worker<br/>drains queue"]
    W -->|investigation| AG["agent<br/>LLM or stub"]
    AG -->|5 read-only tools| MCP["mcp_server"]
    W -->|execution| EX["services/executor<br/>rollback + replay"]
    EX -->|UpdateAlias| AWS["packages/aws<br/>fixture or live AWS"]
    MCP -->|read| AWS
```

### How a request flows

- `services/api` receives the HTTP call, saves the decision and queues an operation. It never does the work itself.
- `services/worker` picks up queued operations.
  - `dispatch_worker` calls the demo Lambda and turns failures into incidents.
  - `investigation_worker` runs `agent/`, which reads evidence through `mcp_server/`.
- `services/executor` is the **only** code that changes the Lambda alias (the rollback).
- `packages/` holds the shared model, storage and AWS adapters used by everything above.

## Files

### Folders

- **[agent/](agent/)**: the AI investigator (prompt, output schema, LLM agent, offline stub).
- **[mcp_server/](mcp_server/)**: the 5 read-only evidence tools the agent is allowed to use.
- **[services/](services/)**: the running processes (API, workers, executor).
- **[packages/](packages/)**: shared libraries (domain model, storage, AWS gateway).
- **[contracts/](contracts/)**: OpenAPI and MCP tool JSON schemas.
- **[demo/](demo/)**: the demo Lambda being monitored and recovered, plus its config manifests.
- **[scripts/](scripts/)**: command-line tools (run, seed, break, deploy, smoke test).
- **[evals/](evals/)**: evaluation harness for the investigator.
- **[tests/](tests/)**: pytest suite.
- **`data/`**: SQLite files created at runtime (git-ignored).

### Files

- **`pyproject.toml`**: dependencies (`dev` and `nvidia` extras) and pytest, ruff and mypy settings.

## How to run / test

- Install: `../.venv/bin/pip install -e ".[dev]"` (or `uv pip install -e ".[dev]"`)
- Start the API: `../.venv/bin/python scripts/run_api.py` (serves on 127.0.0.1:8080)
- Start the worker (second terminal): `../.venv/bin/python scripts/run_worker.py`
- Run tests: `../.venv/bin/pytest -q`
- Run the full offline demo: `../.venv/bin/python scripts/run_fixture_demo.py --reset`

## Related docs

- [Architecture](../docs/architecture.md)
- [Build status](../docs/BUILD_STATUS.md)
- [API contract](../docs/specs/IncidentPilot-API-Contract.md)

---

[↑ Back to top](#top)
