<a id="top"></a>

[🏠 Home](../../README.md) › [backend](../README.md) › **agent**

# backend/agent/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- The AI investigator: looks at one incident, gathers evidence, returns a diagnosis.
- It can **recommend** a rollback. It can **never approve or run** one.
- Pick the investigator with `INCIDENTPILOT_AGENT_MODE`: `stub` (default, offline), `bedrock` or `nvidia`.

## Structure

```text
agent/
├── __init__.py           # package marker
├── budget_hook.py        # caps each investigation at 12 tool calls or 90…
├── investigator.py       # the real LLM agent
├── prompt.py             # the system prompt
├── schema.py             # the structured output the model must return
└── stub_investigator.py  # a fixed, rule-based investigator
```

## How it works

```mermaid
sequenceDiagram
    participant W as investigation_worker
    participant A as agent (investigator.py)
    participant M as mcp_server (subprocess)
    participant P as plan_policy.py
    W->>A: investigate(incident)
    A->>M: start, bound to this incident only
    loop max 12 tool calls / 90 s (budget_hook.py)
        A->>M: get_error_evidence, get_release_diff, ...
        M-->>A: evidence JSON
    end
    A-->>W: DiagnosisOut (schema.py)
    W->>P: evaluate(diagnosis)
    P-->>W: plan or refusal (no LLM here)
```

## Files

- **`prompt.py`**: the system prompt (`SYSTEM_PROMPT`).
  <details><summary>Details</summary>

  - Bump `PROMPT_VERSION` whenever you change the wording.
  - The version is saved on every diagnosis so eval results can be reproduced.

  </details>

- **`schema.py`**: the structured output the model must return (`DiagnosisOut`, `HypothesisOut`).
  <details><summary>Details</summary>

  - The model cannot set IDs, timestamps or the model name; the host fills those in.

  </details>

- **`investigator.py`**: the real LLM agent (Strands, Bedrock or NVIDIA).
  <details><summary>Details</summary>

  - Starts `mcp_server` as a subprocess bound to one incident.
  - Gives the agent only the 5 read-only tools.
  - Status: written, not yet run against live Bedrock.

  </details>

- **`budget_hook.py`**: caps each investigation at 12 tool calls or 90 seconds, enforced in code.
- **`stub_investigator.py`**: a fixed, rule-based investigator (no LLM).
  <details><summary>Details</summary>

  - Used by CI, tests and the offline demo.
  - Calls the same evidence functions as the real agent.

  </details>

- **`__init__.py`**: package marker.

## How to run / test

- Agent tests: `../.venv/bin/pytest tests/policy/test_model_provider.py tests/integration -q` (from `backend/`)
- Evaluate the stub: `../.venv/bin/python evals/run_evals.py --repeats 3`
- Evaluate a real model: `INCIDENTPILOT_AGENT_MODE=bedrock ../.venv/bin/python evals/run_evals.py`

## Related docs

- Prompt and limits: [Build Brief section 8](../../docs/specs/IncidentPilot-Claude-Build-Brief.md)
- Why one agent: [decision 0001](../../docs/decisions/0001-single-agent-read-only-mcp.md)
- Why read-only tools: [decision 0002](../../docs/decisions/0002-read-only-mcp.md)
- Model choice: [decision 0008](../../docs/decisions/0008-model-selection.md)

---

[↑ Back to top](#top)
