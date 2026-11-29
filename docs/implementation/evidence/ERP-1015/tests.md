# ERP-1015 Tests

- `DATABASE_URL=postgres://postgres@localhost:55441/naai_a pnpm db:migrate` — passed (applied through `0082_keyset_list_indexes_3`).
- `DATABASE_URL=postgres://postgres@localhost:55441/naai_a RUN_DB_INTEGRATION=1 pnpm --filter @naai-erp/api exec vitest run src/customer-service-subscriptions src/funding-rules src/discovery` — passed (7 test files, 17 tests, including `T-INT-READ-003` walking 120 rows per resource without gaps or duplicates).
- `DATABASE_URL=postgres://postgres@localhost:55441/naai_a RUN_DB_INTEGRATION=1 pnpm --filter @naai-erp/api exec vitest run --maxWorkers=2` (clean DB) — passed (110 test files passed, 0 failed, 430 tests passed).
- `pnpm --filter @naai-erp/api lint` & `npx eslint apps/api/src` — passed (0 errors).
- `pnpm check:file-size -- --update` & `pnpm check:file-size` — passed.
- `node scripts/list-endpoint-inventory.mjs --check` — passed.
- `pnpm test:docs` — passed.
