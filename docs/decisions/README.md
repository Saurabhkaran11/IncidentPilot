<a id="top"></a>

[🏠 Home](../../README.md) › [docs](../README.md) › **decisions**

# docs/decisions/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files)

## Purpose

- Architecture Decision Records (ADRs): one short file per decision, with context and consequences.
- Add a new one as `NNNN-short-title.md` when you make a design choice others need to know.

## Structure

```text
decisions/
├── 0001-single-agent-read-only-mcp.md
├── 0002-read-only-mcp.md
├── 0003-plan-digest-and-approval.md
├── 0004-separate-executor-identity.md
├── 0005-outbox-and-queues.md
├── 0006-fixture-live-adapters.md
├── 0007-aws-account-dependency.md
├── 0008-model-selection.md
├── 0009-local-operator-auth.md
├── 0010-alias-rollback-not-iam-expansion.md
├── 0011-bounded-replay.md
└── 0012-iac-drift.md
```

## Files

### AI agent

- **[0001](0001-single-agent-read-only-mcp.md)**: one agent, not a swarm.
- **[0002](0002-read-only-mcp.md)**: the agent's tools are read-only, enforced by structure.
- **[0008](0008-model-selection.md)**: model ID is configuration; token usage is recorded.

### Approval and execution

- **[0003](0003-plan-digest-and-approval.md)**: an approval is tied to the plan's digest, not to an intention.
- **[0004](0004-separate-executor-identity.md)**: the executor is a separate identity.
- **[0010](0010-alias-rollback-not-iam-expansion.md)**: roll back the deployment; never widen IAM to hide an error.
- **[0011](0011-bounded-replay.md)**: replay only the request IDs in the approved plan.

### Infrastructure and runtime

- **[0005](0005-outbox-and-queues.md)**: save the job before acknowledging the command.
- **[0006](0006-fixture-live-adapters.md)**: one gateway interface, fixture and live versions, mode always visible.
- **[0007](0007-aws-account-dependency.md)**: the live demo is blocked on AWS account setup.
- **[0009](0009-local-operator-auth.md)**: the local operator token is a demo tool, not real auth.
- **[0012](0012-iac-drift.md)**: the alias rollback causes IaC drift, and the receipt says so.

---

[↑ Back to top](#top)
