<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [tests](../README.md) › **policy**

# backend/tests/policy/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test)

## Purpose

- Unit tests for the decision rules.

## Structure

```text
policy/
├── test_model_provider.py  # picking Bedrock vs NVIDIA, model IDs, missing-key errors
├── test_plan_digest.py     # same plan → same digest
├── test_plan_policy.py     # one test per plan-policy gate
└── test_state_machine.py   # allowed and forbidden incident state changes
```

## Files

- **`test_plan_digest.py`**: same plan → same digest; changing an execution field changes it.
- **`test_plan_policy.py`**: one test per plan-policy gate; each refusal names its reason.
- **`test_state_machine.py`**: allowed and forbidden incident state changes.
- **`test_model_provider.py`**: picking Bedrock vs NVIDIA, model IDs, missing-key errors.

## How to run / test

- `../.venv/bin/pytest tests/policy -q` (from `backend/`)

---

[↑ Back to top](#top)
