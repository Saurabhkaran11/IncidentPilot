<a id="top"></a>

[🏠 Home](../../README.md) › [backend](../README.md) › **packages**

# backend/packages/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [How it works](#how-it-works) · [Files](#files)

## Purpose

- Shared libraries used by every service. Nothing here runs by itself.

## Structure

```text
packages/
├── aws/         # access to the monitored app's AWS resources
├── domain/      # entities, states, recovery plan, plan policy
├── storage/     # database interface and its SQLite version
└── __init__.py  # package marker
```

## How it works

```mermaid
flowchart LR
    SV["services, agent, mcp_server"] --> DM["domain"]
    SV --> ST["storage"]
    SV --> AW["aws"]
    ST --> DM
    AW --> DM
```

## Files

### Folders

- **[domain/](domain/)**: entities, states, recovery plan, plan policy.
- **[storage/](storage/)**: database interface and its SQLite version (IncidentPilot's own data).
- **[aws/](aws/)**: access to the monitored app's AWS resources (simulated or real).
- **`__init__.py`**: package marker.

---

[↑ Back to top](#top)
