<a id="top"></a>

[🏠 Home](../README.md) › **.github**

# .github/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files)

## Purpose

- GitHub configuration.

## Structure

```text
.github/
├── workflows/
│   └── ci.yml
└── pull_request_template.md  # checklist shown when opening a PR
```

## Files

- **`workflows/ci.yml`**: CI on every push to `main` and every PR (Python 3.12 and 3.13).
  <details><summary>Details</summary>

  - Runs in `backend/`: install, ruff, mypy, pytest, OpenAPI contract check, offline demo.

  </details>

- **`pull_request_template.md`**: checklist shown when opening a PR.

---

[↑ Back to top](#top)
