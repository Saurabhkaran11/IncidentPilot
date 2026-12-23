<a id="top"></a>

[🏠 Home](../../../README.md) › [backend](../../README.md) › [packages](../README.md) › **aws**

# backend/packages/aws/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files) · [How to run / test](#how-to-run--test) · [Related docs](#related-docs)

## Purpose

- Reads and changes the **monitored demo app's** AWS resources: Lambda alias, DynamoDB tables, CloudWatch logs.
- Code depends only on the `AwsGateway` interface. Fixture vs live is chosen once at startup.

## Structure

```text
aws/
├── __init__.py         # package marker
├── fixture_gateway.py  # simulated AWS, no network
├── gateway.py          # the AwsGateway interface and its result types
└── live_gateway.py     # real AWS through boto3
```

## Files

- **`gateway.py`**: the `AwsGateway` interface and its result types.
- **`fixture_gateway.py`**: simulated AWS, no network.
  <details><summary>Details</summary>

  - Stores state in `data/fixture_aws.db`.
  - Runs the real Lambda code in-process.

  </details>

- **`live_gateway.py`**: real AWS through boto3.
  <details><summary>Details</summary>

  - Permissions come from the IAM roles in `infra/`.
  - Status: written, not yet run against a real account.

  </details>

- **`__init__.py`**: package marker.

## How to run / test

- Use real AWS: put `INCIDENTPILOT_MODE=aws_live` in front of any script (needs AWS credentials)

## Related docs

- [Decision 0006: fixture and live adapters](../../../docs/decisions/0006-fixture-live-adapters.md)
- [Permissions](../../../docs/permissions.md)

---

[↑ Back to top](#top)
