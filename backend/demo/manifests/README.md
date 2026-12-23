<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [demo](../README.md) › **manifests**

# backend/demo/manifests/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [Related docs](#related-docs)

## Purpose

- Trusted configuration for the demo app. Never taken from a request or from the model.

## Structure

```text
manifests/
├── document-alias-rollback-v1.runbook.json  # the fixed runbook served by get_runbook
├── document-demo.app.json                   # the one registered application
└── document-demo.deployments.json           # the two published versions, G
```

## How it works

### Who writes these files

- Fixture mode: `scripts/seed_fixture.py` reads them.
- Live mode: `scripts/deploy_demo_workload.py` rewrites them after publishing real versions.
- Current status: see `docs/BUILD_STATUS.md`.

## Files

- **`document-demo.app.json`**: the one registered application.
  <details><summary>Details</summary>

  - `region` and `account_id` are placeholders (`us-east-1` / `000000000000`) until a real deploy.
  - `scripts/deploy_demo_workload.py` overwrites them with real values.

  </details>

- **`document-demo.deployments.json`**: the two published versions, G (good) and B (bad).
  <details><summary>Details</summary>

  - Records which `RESULTS_TABLE` each uses and a `config_fingerprint`.
  - Fingerprint = `sha256({"RESULTS_TABLE": ..., "SCHEMA_VERSION": ...})`, the same hash `get_release_diff` returns.
  - Fixture mode uses versions `"6"` (good) and `"7"` (bad) to match the API contract examples.
  - These are **not** real Lambda version numbers; a real deploy replaces them.

  </details>

- **`document-alias-rollback-v1.runbook.json`**: the fixed runbook served by `get_runbook`.
  <details><summary>Details</summary>

  - Editing `eligibility_checks` or `contraindications` changes what `packages/domain/plan_policy.py` requires before building a plan.

  </details>

## Related docs

- [demo/README.md](../README.md)
- [Build status](../../../docs/BUILD_STATUS.md)

---

[↑ Back to top](#top)
