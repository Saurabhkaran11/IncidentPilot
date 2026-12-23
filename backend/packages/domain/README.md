<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [packages](../README.md) › **domain**

# backend/packages/domain/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- The core business rules, defined once. Plain Python and Pydantic, no database or web code.

## Structure

```text
domain/
├── __init__.py       # package marker
├── config.py         # trusted app and deployment config, loaded from…
├── enums.py          # every fixed list of values
├── errors.py         # the standard API error format and ApiError
├── events.py         # list of timeline event types
├── ids.py            # new_id, prefixed IDs
├── models.py         # main entities
├── plan.py           # RecoveryPlan and its SHA-256 digest
├── plan_policy.py    # evaluate, the rule-based check that turns a diagnosis…
├── state_machine.py  # allowed state changes
└── types.py          # shared constrained field types
```

## How it works

```mermaid
stateDiagram-v2
    [*] --> detected
    detected --> investigating
    investigating --> needs_information
    investigating --> awaiting_approval
    awaiting_approval --> rejected
    awaiting_approval --> applying
    applying --> verifying
    verifying --> replaying
    verifying --> needs_attention
    replaying --> recovered
    replaying --> service_restored_pending_requests
```

### Incident states

- `detected` → `investigating` → `needs_information` or `awaiting_approval`
- `awaiting_approval` → `rejected` or `applying` → `verifying` → `replaying`
- Final: `recovered`, `service_restored_pending_requests`, `needs_attention`

## Files

- **`models.py`**: main entities: `Incident`, `Evidence`, `Diagnosis`, `Approval`, `Operation`, `Receipt`, `DemoRequest` and others.
- **`enums.py`**: every fixed list of values (modes, states, operation types, error codes).
- **`state_machine.py`**: allowed state changes (`transition`, `can_transition`, `is_terminal`).
- **`plan.py`**: `RecoveryPlan` and its SHA-256 digest. An approval is tied to this exact digest.
  <details><summary>Details</summary>

  - Changing how the digest is computed needs a new `schema_version`.

  </details>

- **`plan_policy.py`**: `evaluate`, the rule-based check that turns a diagnosis into a plan, or refuses and says why.
- **`config.py`**: trusted app and deployment config, loaded from `demo/manifests/`.
- **`events.py`**: list of timeline event types.
- **`errors.py`**: the standard API error format and `ApiError`.
- **`ids.py`**: `new_id`, prefixed IDs (`inc_`, `plan_`, `op_` and so on).
- **`types.py`**: shared constrained field types.
- **`__init__.py`**: package marker.

## How to run / test

- Policy tests: `../.venv/bin/pytest tests/policy -q` (from `backend/`)

## Related docs

- [Decision 0003: plan digest and approval](../../../docs/decisions/0003-plan-digest-and-approval.md)
- [Build Brief section 9: state and data contracts](../../../docs/specs/IncidentPilot-Claude-Build-Brief.md)

---

[↑ Back to top](#top)
