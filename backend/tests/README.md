<a id="top"></a>

[🏠 Home](../../README.md) › [backend](../README.md) › **tests**

# backend/tests/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- pytest suite. Runs fully offline: no AWS, no LLM, no network.
- Run from `backend/`: `../.venv/bin/pytest -q`.

## Structure

```text
tests/
├── contract/                        # the MCP tools match their published JSON Schemas
│   ├── test_mcp_evidence_tools.py
│   └── test_mcp_stdio_roundtrip.py
├── integration/                     # full scenarios
│   ├── test_abstention.py
│   ├── test_execution_guards.py
│   ├── test_happy_path.py
│   ├── test_prompt_injection.py
│   └── test_replay_and_receipt.py
├── policy/                          # rules in isolation
│   ├── test_model_provider.py
│   ├── test_plan_digest.py
│   ├── test_plan_policy.py
│   └── test_state_machine.py
└── conftest.py                      # fixtures that give every test its own seeded fake…
```

## Files

### Folders

- **[contract/](contract/)**: the MCP tools match their published JSON Schemas.
- **[integration/](integration/)**: full scenarios (happy path, refusals, prompt injection, replay).
- **[policy/](policy/)**: rules in isolation (plan digest, plan policy, state machine, model provider).

### Files

- **`conftest.py`**: fixtures that give every test its own seeded fake world in a temp folder.
  <details><summary>Details</summary>

  - `world`: seeded, healthy.
  - `broken_world`: fault injected.
  - `investigated_world`: already investigated, with a plan.

  </details>

## How to run / test

- All: `../.venv/bin/pytest -q` (from `backend/`)
- One folder: `../.venv/bin/pytest tests/integration -q`
- One test by name: `../.venv/bin/pytest -k prompt_injection -q`

---

[↑ Back to top](#top)
