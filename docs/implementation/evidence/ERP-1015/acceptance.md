# ERP-1015 Acceptance

1. **SQL keyset pagination for target routes (`BR-READ-001..003`)**: `GET /customer-service-subscriptions`, `GET /service-plans`, and `GET /funding-rules` bound `limit` (default 50, max 200), emit opaque keyset cursors with `id` tiebreaker, return `page` and `meta`, and support `q`, `sort`, and `includeTotal`.
2. **Default ordering preserved**: Subscriptions keep `(starts_on desc, id)`, service plans keep `(name asc, id asc)`, and funding rules keep `(priority asc, created_at asc, id asc)`.
3. **RBAC & ingestion invariants intact**: Unauthorized roles still receive `403 FORBIDDEN` before query validation on `GET /funding-rules`, and `resolveForIngestion` continues to evaluate the full active rule set beyond page 1.
4. **Indexes & contracts**: Migration `0082_keyset_list_indexes_3.sql` adds matching composite indexes, `docs/api/openapi-v1.json` marks all three routes with `x-naai-list: true` and paging parameters, and `docs/api/list-endpoint-inventory.md` is current.
