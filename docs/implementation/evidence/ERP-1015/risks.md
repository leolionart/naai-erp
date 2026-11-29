# ERP-1015 Risks

- **Collation consistency on `service_plans.name`**: Both the SQL `ORDER BY name, id` clause and the keyset predicate `name > $k OR (name = $k AND id > $id)` execute within PostgreSQL using the column's B-tree collation, ensuring consistent total ordering within a database instance.
- **Ingestion funding resolution**: `FundingRulesService.resolveForIngestion` intentionally uses `store.list()` rather than `store.listPage()` so rules past index 50 remain active during invoice/expense ingestion.
