<a id="top"></a>

[🏠 Home](../README.md) › **docs**

# docs/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files)

## Purpose

- Project documentation: specs, design decisions, architecture and status.

## Structure

```text
docs/
├── decisions/                                    # architecture decision records
│   ├── 0001-single-agent-read-only-mcp.md
│   ├── 0002-read-only-mcp.md
│   ├── 0003-plan-digest-and-approval.md
│   ├── 0004-separate-executor-identity.md
│   ├── 0005-outbox-and-queues.md
│   ├── 0006-fixture-live-adapters.md
│   ├── 0007-aws-account-dependency.md
│   ├── 0008-model-selection.md
│   ├── 0009-local-operator-auth.md
│   ├── 0010-alias-rollback-not-iam-expansion.md
│   ├── 0011-bounded-replay.md
│   └── 0012-iac-drift.md
├── specs/                                        # the original product spec, API contract, MCP tool…
│   ├── IncidentPilot-API-Contract.md
│   ├── IncidentPilot-Claude-Build-Brief.md
│   ├── IncidentPilot-MCP-Tools.json
│   └── START-HERE-Claude.md
├── architecture.md                               # system diagram and data flow
├── BUILD_STATUS.md                               # what is built, tested, untested and missing
├── permissions.md                                # the six AWS identities
└── web-console-redesign.md                       # frontend redesign audit, plan and backend gaps
```

## Files

### Start here

- **[BUILD_STATUS.md](BUILD_STATUS.md)**: what is built, tested, untested and missing. Check this before trusting any claim.
- **[architecture.md](architecture.md)**: system diagram and data flow.

### Other files

- **[permissions.md](permissions.md)**: the six AWS identities (IAM roles) and what each one may do.
- **[web-console-redesign.md](web-console-redesign.md)**: frontend redesign audit, plan and backend gaps.

### Folders

- **[specs/](specs/)**: the original product spec, API contract, MCP tool schemas and the AI build prompt.
- **[decisions/](decisions/)**: architecture decision records (why things are built this way).

---

[↑ Back to top](#top)
