import { createHash, randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../bootstrap.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1" && process.env.DATABASE_URL;
const describeIntegration = enabled ? describe : describe.skip;

describeIntegration("T-INT-READ-003 keyset lists: ERP-1015 routes", () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const org = `org-erp1015-${randomUUID().slice(0, 8)}`;
  const ownerToken = `erp1015-owner-${org}`;
  const pmToken = `erp1015-pm-${org}`;
  let app: Awaited<ReturnType<typeof createApp>>;
  const base = `/api/v1/organizations/${org}`;

  const get = async (path: string, token = ownerToken) => {
    const response = await app.inject({
      method: "GET",
      url: `${base}${path}`,
      headers: { authorization: `Bearer ${token}` },
    });
    return { status: response.statusCode, body: response.json() };
  };

  const walk = async (path: string, limit: number, itemsKey: "items" | "rules" = "items") => {
    const ids: string[] = [];
    let cursor: string | undefined;
    for (let guard = 0; guard < 25; guard += 1) {
      const sep = path.includes("?") ? "&" : "?";
      const { status, body } = await get(
        `${path}${sep}limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      );
      expect(status).toBe(200);
      const list = body.data[itemsKey] as { id: string }[];
      ids.push(...list.map((item) => item.id));
      cursor = body.page?.nextCursor ?? body.data.nextCursor;
      if (!cursor) break;
    }
    return ids;
  };

  beforeAll(async () => {
    await pool.query(`insert into users (id,email,display_name) values ($1,$2,'ERP-1015 Owner')`, [
      `${org}-owner`,
      `${org}@example.test`,
    ]);
    await pool.query(
      `insert into organizations (id,legal_name,base_currency,timezone)
       values ($1,'ERP 1015 Keyset Org','VND','Asia/Ho_Chi_Minh')`,
      [org],
    );
    await pool.query(
      `insert into organization_memberships (organization_id,user_id) values ($1,$2)`,
      [org, `${org}-owner`],
    );
    await pool.query(
      `insert into api_credentials (organization_id,id,actor_id,token_hash,roles)
       values ($1,'cred-owner','owner-user',$2,'["owner","accountant"]'),
              ($1,'cred-pm','pm-user',$3,'["project_manager"]')`,
      [
        org,
        createHash("sha256").update(ownerToken).digest("hex"),
        createHash("sha256").update(pmToken).digest("hex"),
      ],
    );
    await pool.query(
      `insert into dimension_values (organization_id,kind,code,name,is_active)
       values ($1,'service_line','RETAINER_FEE','Dịch vụ định kỳ',true),
              ($1,'service_line','CONSULTING','Tư vấn',true)`,
      [org],
    );
    await pool.query(
      `insert into accounts (organization_id,code,name,root_type)
       values ($1,'111-CASH','Cash','asset')`,
      [org],
    );
    await pool.query(
      `insert into financial_accounts (organization_id,id,code,kind,display_name,currency,ledger_account_code,status,created_by,updated_by)
       values ($1,'cash-1','CASH-1','cash','Company Cash','VND','111-CASH','active','seed','seed')`,
      [org],
    );
    await pool.query(
      `insert into parties (organization_id,id,display_name,status)
       values ($1,'cli-1','Client One','active'),
              ($1,'cli-2','Client Two','active')`,
      [org],
    );
    await pool.query(
      `insert into party_roles (organization_id,party_id,role)
       values ($1,'cli-1','client'),($1,'cli-2','client')`,
      [org],
    );
    await pool.query(
      `insert into projects (organization_id,id,code,name,client_party_id,owner_user_id,contract_type,currency,budget_minor,starts_on,state)
       values ($1,'proj-1','PRJ1','Project One','cli-1',$2,'fixed_fee','VND',0,'2026-01-01','active')`,
      [org, `${org}-owner`],
    );

    // 1. Seed 120 service plans (with duplicate name buckets and duplicate created_at buckets)
    await pool.query(
      `insert into service_plans (
         organization_id,id,code,name,service_line_code,default_unit_price_minor,currency,
         recurrence_frequency,recurrence_interval,billing_day,active,created_by,updated_by,created_at
       )
       select $1,'SP'||lpad(n::text,4,'0'),'PLAN-'||lpad(n::text,4,'0'),
              'Plan Group '||lpad(((n - 1) / 3)::text,3,'0'),
              case when n % 4 = 0 then 'CONSULTING' else 'RETAINER_FEE' end,
              1000000,'VND','month',1,1,(n % 5 <> 0),'seed','seed',
              timestamptz '2026-08-20T12:00:00Z' - ((n / 3) || ' minutes')::interval
         from generate_series(1,120) n`,
      [org],
    );

    // 2. Seed 120 customer service subscriptions (with duplicate starts_on buckets)
    await pool.query(
      `insert into customer_service_subscriptions (
         organization_id,id,customer_party_id,service_plan_id,project_id,starts_on,ends_on,
         quantity,unit_price_minor,currency,recurrence_frequency,recurrence_interval,billing_day,
         lifecycle,lifecycle_reason,created_by,updated_by
       )
       select $1,'SUB'||lpad(n::text,4,'0'),
              case when n % 2 = 0 then 'cli-1' else 'cli-2' end,
              'SP'||lpad(n::text,4,'0'),
              case when n % 2 = 0 then 'proj-1' else null end,
              date '2026-08-01' + (n % 20),
              date '2026-09-30',
              1,1000000,'VND','month',1,1,
              case when n % 3 = 0 then 'draft'::customer_subscription_lifecycle else 'active'::customer_subscription_lifecycle end,
              'Sub note '||n,'seed','seed'
         from generate_series(1,120) n`,
      [org],
    );

    // 3. Seed organization funding default + 120 funding rules (with duplicate priority + created_at buckets)
    await pool.query(
      `insert into organization_funding_defaults (organization_id,default_funding_type,default_financial_account_id,updated_by)
       values ($1,'company_cash','cash-1','seed')`,
      [org],
    );
    await pool.query(
      `insert into funding_rules (
         organization_id,id,name,priority,is_active,match_keyword,target_funding_type,
         target_financial_account_id,created_by,updated_by,created_at
       )
       select $1,'FR'||lpad(n::text,4,'0'),'Funding Rule '||n,
              10 + (n / 4) * 5,
              (n % 6 <> 0),
              'kw-rule-'||lpad(n::text,4,'0'),
              case when n = 115 then 'owner_paid' else 'company_cash' end,
              case when n = 115 then null else 'cash-1' end,
              'seed','seed',
              timestamptz '2026-08-10T08:00:00Z' + ((n / 2) || ' minutes')::interval
         from generate_series(1,120) n`,
      [org],
    );

    app = await createApp();
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
    await pool.end();
  });

  it("pages customer service subscriptions in SQL while preserving filters and starts_on desc order", async () => {
    const first = await get("/customer-service-subscriptions?includeTotal=true");
    expect(first.status).toBe(200);
    expect(first.body.data.items).toHaveLength(50);
    expect(first.body.data.hasMore).toBe(true);
    expect(first.body.data.total).toBe(120);
    expect(first.body.page.total).toBe(120);
    expect(first.body.meta.count).toBe(50);
    expect(first.body.data.items[0].nextActions).toContain("schedule-preview");

    const ids = await walk("/customer-service-subscriptions", 40);
    expect(ids).toHaveLength(120);
    expect(new Set(ids).size).toBe(120);

    const asc = await get("/customer-service-subscriptions?sort=date_asc&limit=15");
    const starts = asc.body.data.items.map((x: { startsOn: string }) => x.startsOn);
    expect([...starts].sort()).toEqual(starts);
    expect((await walk("/customer-service-subscriptions?sort=date_asc", 45)).length).toBe(120);

    const byClient = await get(
      "/customer-service-subscriptions?customerPartyId=cli-1&includeTotal=true",
    );
    expect(byClient.body.data.total).toBe(60);
    const byAlias = await get("/customer-service-subscriptions?customerId=cli-1&includeTotal=true");
    expect(byAlias.body.data.total).toBe(60);

    const activeOn = await get(
      "/customer-service-subscriptions?activeOn=2026-08-25&includeTotal=true",
    );
    expect(activeOn.body.data.total).toBe(80);

    const searched = await get("/customer-service-subscriptions?q=Sub%20note%20109&limit=20");
    expect(searched.body.data.items.map((x: { id: string }) => x.id)).toEqual(["SUB0109"]);

    const deep = await get("/customer-service-subscriptions/SUB0115");
    expect(deep.status).toBe(200);
    expect(deep.body.data.id).toBe("SUB0115");

    expect((await get("/customer-service-subscriptions?sort=bogus")).status).toBe(400);
    expect((await get("/customer-service-subscriptions?activeOn=bad")).status).toBe(400);
    expect((await get("/customer-service-subscriptions?limit=abc")).status).toBe(400);
    expect((await get("/customer-service-subscriptions?cursor=not-a-cursor")).status).toBe(400);
  });

  it("pages service plans in SQL while preserving default (name, id) order", async () => {
    const first = await get("/service-plans?includeTotal=true");
    expect(first.status).toBe(200);
    expect(first.body.data.items).toHaveLength(50);
    expect(first.body.data.hasMore).toBe(true);
    expect(first.body.data.total).toBe(120);
    expect(first.body.data.items[0].name).toBe("Plan Group 000");

    const ids = await walk("/service-plans", 35);
    expect(ids).toHaveLength(120);
    expect(new Set(ids).size).toBe(120);

    expect((await walk("/service-plans?sort=name_desc", 45)).length).toBe(120);
    expect((await walk("/service-plans?sort=date_desc", 45)).length).toBe(120);
    expect((await walk("/service-plans?sort=date_asc", 45)).length).toBe(120);

    const inactive = await get("/service-plans?active=false&includeTotal=true");
    expect(inactive.body.data.total).toBe(24);
    const consulting = await get("/service-plans?serviceLineCode=CONSULTING&includeTotal=true");
    expect(consulting.body.data.total).toBe(30);

    const searched = await get("/service-plans?q=PLAN-0098&limit=20");
    expect(searched.body.data.items.map((x: { id: string }) => x.id)).toEqual(["SP0098"]);

    expect((await get("/service-plans?sort=wrong")).status).toBe(400);
    expect((await get("/service-plans?active=maybe")).status).toBe(400);
    expect((await get("/service-plans?cursor=not-a-cursor")).status).toBe(400);
  });

  it("enforces RBAC first and pages funding rules by (priority, created_at, id) without truncating ingestion resolution", async () => {
    expect((await get("/funding-rules?sort=wrong", pmToken)).status).toBe(403);

    const first = await get("/funding-rules?includeTotal=true");
    expect(first.status).toBe(200);
    expect(first.body.data.defaultFunding.defaultFunding).toEqual({
      type: "company_cash",
      financialAccountId: "cash-1",
    });
    expect(first.body.data.rules).toHaveLength(50);
    expect(first.body.data.hasMore).toBe(true);
    expect(first.body.data.total).toBe(120);

    const ids = await walk("/funding-rules", 35, "rules");
    expect(ids).toHaveLength(120);
    expect(new Set(ids).size).toBe(120);

    expect((await walk("/funding-rules?sort=priority_desc", 45, "rules")).length).toBe(120);
    expect((await walk("/funding-rules?sort=date_desc", 45, "rules")).length).toBe(120);
    expect((await walk("/funding-rules?sort=date_asc", 45, "rules")).length).toBe(120);

    const inactive = await get("/funding-rules?isActive=false&includeTotal=true");
    expect(inactive.body.data.total).toBe(20);

    const searched = await get("/funding-rules?q=kw-rule-0115&limit=20");
    expect(searched.body.data.rules.map((x: { id: string }) => x.id)).toEqual(["FR0115"]);

    // Verify ingestion evaluation still sees rules past page 1 (rule #115)
    const evalDeep = await app.inject({
      method: "POST",
      url: `${base}/funding-rules/test`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { description: "Expense matching kw-rule-0115" },
    });
    expect(evalDeep.statusCode).toBe(201);
    expect(evalDeep.json().data.matchedRule?.id).toBe("FR0115");

    expect((await get("/funding-rules?sort=bogus")).status).toBe(400);
    expect((await get("/funding-rules?limit=abc")).status).toBe(400);
    expect((await get("/funding-rules?cursor=not-a-cursor")).status).toBe(400);
  });
});
