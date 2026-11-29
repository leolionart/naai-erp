-- Keyset pagination (BR-READ-002): customer subscriptions, service plans and funding rules.
create index if not exists customer_service_subscriptions_org_starts_on_idx
  on customer_service_subscriptions (organization_id, starts_on desc, id);
--> statement-breakpoint
create index if not exists service_plans_org_name_id_idx
  on service_plans (organization_id, name, id);
--> statement-breakpoint
create index if not exists service_plans_org_created_idx
  on service_plans (organization_id, created_at desc, id);
--> statement-breakpoint
create index if not exists funding_rules_org_priority_order_idx
  on funding_rules (organization_id, priority, created_at, id);
--> statement-breakpoint
create index if not exists funding_rules_org_created_idx
  on funding_rules (organization_id, created_at desc, id);
