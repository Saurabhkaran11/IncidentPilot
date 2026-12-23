<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [tests](../README.md) › **integration**

# backend/tests/integration/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- End-to-end scenarios using the fixture world.

## Structure

```text
integration/
├── test_abstention.py          # AccessDenied without config evidence must lead to no…
├── test_execution_guards.py    # executor refuses a moved alias, expired plan, wrong…
├── test_happy_path.py          # bad config with full evidence → eligible plan →…
├── test_prompt_injection.py    # instructions hidden in logs are treated as data, never…
└── test_replay_and_receipt.py  # replay is bounded, duplicates are safe, partial…
```

## Files

- **`test_happy_path.py`**: bad config with full evidence → eligible plan → approved rollback → recovered.
- **`test_abstention.py`**: `AccessDenied` without config evidence must lead to **no action**.
- **`test_execution_guards.py`**: executor refuses a moved alias, expired plan, wrong digest, failed canary.
- **`test_prompt_injection.py`**: instructions hidden in logs are treated as data, never as commands.
- **`test_replay_and_receipt.py`**: replay is bounded, duplicates are safe, partial recovery is reported honestly.

## How to run / test

- `../.venv/bin/pytest tests/integration -q` (from `backend/`)

---

[↑ Back to top](#top)
