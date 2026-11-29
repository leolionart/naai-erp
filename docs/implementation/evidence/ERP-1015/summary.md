# ERP-1015 Summary

## Outcome
Converted three organization-scoped list routes to SQL keyset pagination (`BR-READ-001..003`) while preserving existing response envelopes, RBAC checks, filters, and default sort orders:

1. `GET /api/v1/organizations/:organizationId/customer-service-subscriptions` — SQL keyset pagination ordered by `(starts_on desc, id)` by default (`sort=date_desc|date_asc`), supporting `limit`, `cursor`, `includeTotal`, `q`, `customerPartyId`/`customerId`, `servicePlanId`, `projectId`, `lifecycle`, and `activeOn`.
2. `GET /api/v1/organizations/:organizationId/service-plans` — SQL keyset pagination preserving default catalog order `(name asc, id asc)` (`sort=name_asc|name_desc|date_desc|date_asc`), supporting `limit`, `cursor`, `includeTotal`, `q`, `active`, and `serviceLineCode`.
3. `GET /api/v1/organizations/:organizationId/funding-rules` — SQL keyset pagination preserving default rule evaluation order `(priority asc, created_at asc, id asc)` (`sort=priority_asc|priority_desc|date_desc|date_asc`), preserving `{ defaultFunding, rules }` response shape and keeping `store.list()` unpaginated for internal ingestion rule evaluation (`resolveForIngestion`).

## Files Changed
- `db/migrations/0082_keyset_list_indexes_3.sql`
- `db/migrations/meta/_journal.json`
- `apps/api/src/customer-service-subscriptions/customer-service-subscription-list.queries.ts`
- `apps/api/src/customer-service-subscriptions/pg-customer-service-subscription.store.ts`
- `apps/api/src/customer-service-subscriptions/customer-service-subscription.service.ts`
- `apps/api/src/customer-service-subscriptions/customer-service-subscription.controller.ts`
- `apps/api/src/customer-service-subscriptions/keyset-lists-erp1015.integration.test.ts`
- `apps/api/src/funding-rules/funding-rules-list.queries.ts`
- `apps/api/src/funding-rules/pg-funding-rules.store.ts`
- `apps/api/src/funding-rules/funding-rules.service.ts`
- `apps/api/src/funding-rules/funding-rules.controller.ts`
- `apps/api/src/funding-rules/funding-rules.types.ts`
- `docs/api/openapi-v1.json`
- `docs/api/list-endpoint-inventory.md`
- `docs/implementation/task-ledger.yaml`
