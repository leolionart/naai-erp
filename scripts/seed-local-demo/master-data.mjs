import {
  demoAccountHierarchyEdges,
  demoAccounts as accounts,
  demoMappingLines as mappingLines,
} from "../seed-local-demo-accounts.mjs";

export async function seedMasterData(ctx) {
  const { createMaster, note, year, startsOn, endsOn } = ctx;
  await createMaster("fiscal-years", { year, starts_on: startsOn, ends_on: endsOn }, "fy-2026");
  for (let month = 1; month <= 12; month += 1) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0));
    await createMaster(
      "fiscal-periods",
      {
        fiscal_year: year,
        period_number: month,
        starts_on: start.toISOString().slice(0, 10),
        ends_on: end.toISOString().slice(0, 10),
      },
      `period-${month}`,
    );
  }
  for (const [code, name, root_type, is_control_account, allow_manual_posting] of accounts)
    await createMaster(
      "accounts",
      { code, name, root_type, is_control_account, allow_manual_posting, is_active: true },
      `account-${code}`,
    );
  for (const edge of demoAccountHierarchyEdges)
    await createMaster("account-hierarchy-edges", edge, `account-edge-${edge.child_code}`);
  for (const [code, name, kind, rate] of [
    ["VAT10_OUT", "VAT đầu ra 10%", "vat_output", "0.10"],
    ["VAT10_IN", "VAT đầu vào 10%", "vat_input", "0.10"],
    ["CIT20", "Thuế thu nhập doanh nghiệp 20%", "cit", "0.20"],
  ])
    await createMaster(
      "tax-code-versions",
      {
        code,
        name,
        kind,
        rate,
        effective_from: startsOn,
        review_state: "accountant_approved",
        required_evidence: [],
        reviewed_by: "local-demo",
        reviewed_at: "2026-01-01T00:00:00.000Z",
        review_reason: "Synthetic local demo",
      },
      `tax-${code}`,
    );
  for (const [kind, code, name] of [
    ["cost_center", "GENERAL", "Vận hành chung"],
    ["service_line", "WEB", "Thiết kế và phát triển web"],
    ["category", "DEMO", "Dữ liệu demo"],
  ])
    await createMaster(
      "dimensions",
      { kind, code, name, is_active: true },
      `dimension-${kind}-${code}`,
    );
  for (const party of [
    {
      id: "demo-client-a",
      display_name: "Công ty Khách hàng An Phát",
      normalized_tax_id: "0310000001",
      status: "active",
    },
    {
      id: "demo-client-b",
      display_name: "Công ty Khách hàng Bình Minh",
      normalized_tax_id: "0310000002",
      status: "active",
    },
    {
      id: "demo-supplier-a",
      display_name: "Nhà cung cấp Minh Long",
      normalized_tax_id: "0310000003",
      status: "active",
    },
    { id: "demo-freelancer-ui", display_name: "Freelancer Nguyễn Minh Anh", status: "active" },
    { id: "demo-dev-contractor", display_name: "Dev Backend Trần Quốc Huy", status: "active" },
    { id: "demo-owner", display_name: "Chủ doanh nghiệp NAAI", status: "active" },
  ])
    await createMaster("parties", party, `party-${party.id}`);
  for (const [party_id, role] of [
    ["demo-client-a", "client"],
    ["demo-client-b", "client"],
    ["demo-supplier-a", "supplier"],
    ["demo-freelancer-ui", "freelancer"],
    ["demo-dev-contractor", "freelancer"],
    ["demo-owner", "employee"],
  ])
    await createMaster("party-roles", { party_id, role }, `role-${party_id}-${role}`);
  for (const project of [
    {
      id: "demo-project-web",
      code: "DEMO-WEB",
      name: "Website An Phát",
      client_party_id: "demo-client-a",
      owner_user_id: "local-owner-actor",
      contract_type: "fixed_fee",
      currency: "VND",
      budget_minor: "180000000",
      starts_on: "2026-01-01",
      ends_on: "2026-12-31",
      state: "active",
    },
    {
      id: "demo-project-ai",
      code: "DEMO-AI",
      name: "Trợ lý AI Bình Minh",
      client_party_id: "demo-client-b",
      owner_user_id: "local-owner-actor",
      contract_type: "time_and_materials",
      currency: "VND",
      budget_minor: "120000000",
      starts_on: "2026-03-01",
      ends_on: "2026-12-31",
      state: "active",
    },
  ])
    await createMaster("projects", project, `project-${project.id}`);
  for (const contract of [
    {
      id: "demo-contract-web",
      project_id: "demo-project-web",
      reference: "NAAI-CTR-WEB-2026",
      signed_on: "2026-01-05",
      value_minor: "180000000",
      currency: "VND",
    },
    {
      id: "demo-contract-ai",
      project_id: "demo-project-ai",
      reference: "NAAI-CTR-AI-2026",
      signed_on: "2026-03-05",
      value_minor: "120000000",
      currency: "VND",
    },
  ])
    await createMaster("contracts", contract, `contract-${contract.id}`);
  for (const milestone of [
    {
      id: "demo-milestone-web-design",
      contract_id: "demo-contract-web",
      name: "Nghiệm thu thiết kế và nền tảng website",
      due_on: "2026-07-25",
      amount_minor: "80000000",
      sequence: 1,
    },
    {
      id: "demo-milestone-web-launch",
      contract_id: "demo-contract-web",
      name: "Nghiệm thu triển khai chính thức",
      due_on: "2026-10-15",
      amount_minor: "100000000",
      sequence: 2,
    },
    {
      id: "demo-milestone-ai-pilot",
      contract_id: "demo-contract-ai",
      name: "Nghiệm thu bản pilot trợ lý AI",
      due_on: "2026-08-05",
      amount_minor: "50000000",
      sequence: 1,
    },
    {
      id: "demo-milestone-ai-rollout",
      contract_id: "demo-contract-ai",
      name: "Nghiệm thu triển khai toàn bộ",
      due_on: "2026-11-30",
      amount_minor: "70000000",
      sequence: 2,
    },
  ])
    await createMaster("milestones", milestone, `milestone-${milestone.id}`);
  await createMaster(
    "accounting-workflow-policy",
    {
      allow_self_approval: false,
      self_approval_max_minor: null,
      soft_lock_posting_roles: JSON.stringify(["owner", "finance_admin"]),
      updated_by: "local-demo",
    },
    "workflow-policy",
  );
  note("master-data", "fiscal setup, accounts, tax, dimensions, parties and projects ready");
}

export async function seedPolicies(ctx) {
  const { request, getOrNull, checkerToken, note, startsOn } = ctx;
  for (const definition of [
    { id: "demo-tt133-opening", effectiveFrom: "2025-01-01", effectiveTo: "2025-12-31" },
    { id: "demo-tt133", effectiveFrom: startsOn },
  ]) {
    if (!(await getOrNull(`/financial-statement-mappings/${definition.id}`)))
      await request("/financial-statement-mappings", {
        method: "POST",
        body: {
          ...definition,
          framework: "TT133",
          changeReason: "NAAI local demo",
          lines: mappingLines,
        },
        key: `fs-map-create:${definition.id}`,
      });
    const maps = await request("/financial-statement-mappings");
    const mapping = maps.data.items.find((item) => item.id === definition.id);
    if (mapping?.state === "draft")
      await request(
        `/financial-statement-mappings/${definition.id}/versions/${mapping.version}/approve`,
        {
          method: "POST",
          body: { reason: "Approved synthetic local demo mapping" },
          token: checkerToken,
          key: `fs-map-approve:${definition.id}`,
        },
      );
  }
  const policies = await request("/executive-metric-policies");
  if (!policies.data.items.some((item) => item.id === "demo-executive-policy"))
    await request("/executive-metric-policies", {
      method: "POST",
      body: {
        id: "demo-executive-policy",
        effectiveFrom: startsOn,
        formulaVersion: "executive-metrics-v1",
        formulaPolicy: {
          averageBurnMonths: 3,
          equityConsumedDenominator: "contributed_capital",
          runwayCashSemantic: "unrestricted_cash",
          runwayFlowClass: "operating",
          signedRevenueDenominator: true,
        },
        changeReason: "NAAI local demo",
        mappings: [
          { semantic: "contributed_capital", accountCode: "411-CAPITAL" },
          { semantic: "retained_earnings", accountCode: "421-RE" },
          { semantic: "unrestricted_cash", accountCode: "112-BANK" },
          { semantic: "owner_loan", accountCode: "341-LOAN" },
        ],
      },
      key: "executive-policy-create",
    });
  const currentPolicies = await request("/executive-metric-policies");
  const policy = currentPolicies.data.items.find((item) => item.id === "demo-executive-policy");
  if (policy?.state === "draft")
    await request(
      `/executive-metric-policies/demo-executive-policy/versions/${policy.version}/approve`,
      {
        method: "POST",
        body: { reason: "Approved synthetic executive policy" },
        token: checkerToken,
        key: "executive-policy-approve",
      },
    );
  note("policies", "financial statement and executive metric policies approved");
}
