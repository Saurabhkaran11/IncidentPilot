<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [services](../README.md) › **executor**

# backend/services/executor/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- The **only** code that calls `UpdateAlias` (performs the rollback).
- The agent's tools cannot import this code ([decision 0004](../../../docs/decisions/0004-separate-executor-identity.md)).

## Structure

```text
executor/
├── __init__.py           # package marker
├── replay.py             # run_replay
└── rollback_executor.py  # run_execution
```

## How it works

```mermaid
flowchart TD
    S["execution operation"] --> C{"All checks pass?<br/>approval, expiry, digest,<br/>state, allowlist, alias"}
    C -->|no| X["ExecutionAborted<br/>nothing changed"]
    C -->|yes| U["UpdateAlias to known-good version"]
    U --> V{"Canary + checks pass?"}
    V -->|no| NA["needs_attention<br/>never 'recovered'"]
    V -->|yes| RP["replay.py<br/>only plan's request IDs"]
    RP --> RC["Receipt"]
```

## Files

- **`rollback_executor.py`**: `run_execution`.
  <details><summary>Details</summary>

  - Re-checks everything before acting: approval, expiry, plan digest, incident state, allowlist, manifest, current alias.
  - Moves the alias, runs the canary and checks, writes the receipt.
  - Stops (`ExecutionAborted`) on any mismatch.

  </details>

- **`replay.py`**: `run_replay`.
  <details><summary>Details</summary>

  - Replays only the failed request IDs listed in the approved plan.
  - Stops on a version change or missed deadline; never adds requests.

  </details>

- **`__init__.py`**: package marker.

## How to run / test

- Guard tests: `../.venv/bin/pytest tests/integration/test_execution_guards.py tests/integration/test_replay_and_receipt.py -q` (from `backend/`)

## Related docs

- [Decision 0010: roll back, never widen IAM](../../../docs/decisions/0010-alias-rollback-not-iam-expansion.md)
- [Decision 0011: bounded replay](../../../docs/decisions/0011-bounded-replay.md)

---

[↑ Back to top](#top)
