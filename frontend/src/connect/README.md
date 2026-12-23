<a id="top"></a>

[🏠 Home](../../../README.md) › [frontend](../../README.md) › [src](../README.md) › **connect**

# frontend/src/connect/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- The logic behind the **Connect a product** wizard (`/app/connect`): check the answers, keep a draft, and generate four files for a team to review.
- **Preview only.** Nothing here calls the network or connects to AWS. The files are for review; nothing is applied.
- Supports one setup, stated and not exceeded: an AWS Lambda function behind an alias, a DynamoDB results table, CloudWatch Logs, the runbook `document-alias-rollback-v1` and a 10-minute plan expiry.
- No React in this folder. The wizard UI lives in [`views/Connect.tsx`](../views/Connect.tsx) and [`views/connect/`](../views/connect/).

## Structure

```text
connect/
├── draft.ts     # an empty draft; load, save and clear the draft in localStorage
├── generate.ts  # builds the four files from a valid draft
├── regions.ts   # the AWS regions the wizard offers
├── types.ts     # the draft, the six step ids and the error shape
└── validate.ts  # trimming, slugs and the rules for each step
```

## How it works

```mermaid
flowchart LR
    W["views/Connect.tsx<br/>the wizard"] --> D["draft.ts<br/>localStorage, one draft per account"]
    W --> V["validate.ts<br/>one step at a time"]
    V --> R["regions.ts"]
    W -->|"all steps valid"| G["generate.ts"]
    G --> F["four files:<br/>app config, two policies, setup summary"]
```

- Each step is checked by `validateStep`. `firstInvalidStep` finds the first step to fix before Review.
- `normalise` trims every value and drops empty approvers. Generation always runs on the trimmed draft.
- `slugify` turns a display name into an id (lowercase, letters, digits and hyphens, at most 64 characters). A name that slugs to nothing is refused.
- The draft is stored under `incidentpilot.connect.v1.<account id>`. A draft that is corrupt, from another version or the wrong shape loads as nothing.
- Generated files: `<app-id>.app.json` (the app config, with a SHA-256 fingerprint of the role ARN), `investigator-policy.json`, `executor-policy.json` and `<app-id>.setup.md`. The investigator policy has no model-access statement.

## Files

- **`types.ts`**: `ConnectDraft`, the `StepId` list (`workspace`, `account`, `application`, `evidence`, `approvers`, `review`) and `FieldErrors`.
- **`validate.ts`**: `normalise`, `slugify`, `validateStep` and `firstInvalidStep`. The messages are plain English and name the fix.
- **`draft.ts`**: `emptyDraft`, `loadDraft`, `saveDraft` and `clearDraft`. Storage failures are swallowed: the draft just isn't kept.
- **`regions.ts`**: `AWS_REGIONS`, the commercial regions offered.
- **`generate.ts`**: `generateFiles`, with `buildAppConfig`, `buildInvestigatorPolicy`, `buildExecutorPolicy`, `buildSetupSummary` and `roleFingerprint`. The app config keys mirror `backend/packages/domain/config.py`.

## How to run / test

- Type check: `npm run typecheck` (from `frontend/`)
- Unit-style checks: `npx playwright test e2e/connect-module.spec.ts` (no browser page needed)
- The wizard in a browser: `npx playwright test e2e/connect.spec.ts`

## Related docs

- [views/Connect.tsx](../views/Connect.tsx): the wizard that uses this module
- [e2e/connect-module.spec.ts](../../e2e/connect-module.spec.ts)
- [Enterprise redesign spec](../../../docs/superpowers/specs/2026-12-23-enterprise-redesign-design.md)
- [Permission design](../../../docs/permissions.md)

---

[↑ Back to top](#top)
