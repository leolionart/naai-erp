export async function seedPlanning(ctx) {
  const { request, checkerToken, note, endsOn } = ctx;
  const targets = await request("/revenue-targets");
  if (!targets.data.items.some((item) => item.id === "demo-target-oct-2026"))
    await request("/revenue-targets", {
      method: "POST",
      body: {
        schemaVersion: 1,
        id: "demo-target-oct-2026",
        versionNumber: 1,
        periodKind: "month",
        startsOn: "2026-10-01",
        endsOn: "2026-10-31",
        actualBasis: "invoiced",
        currency: "VND",
        amountMinor: "80000000",
        dimensions: {},
        reason: "NAAI demo October target",
      },
      key: "target-oct-create",
    });
  const target = (await request("/revenue-targets")).data.items.find(
    (item) => item.id === "demo-target-oct-2026",
  );
  if (target?.state === "draft")
    await request("/revenue-targets/demo-target-oct-2026/publish", {
      method: "POST",
      body: {
        schemaVersion: 1,
        expectedResourceVersion: String(target.version ?? target.resourceVersion ?? 1),
        reason: "Publish demo target",
      },
      token: checkerToken,
      key: "target-oct-publish",
    });
  const forecasts = await request("/forecast-versions");
  if (!forecasts.data.items.some((item) => item.id === "demo-forecast-invoiced-2026"))
    await request("/forecast-versions", {
      method: "POST",
      body: {
        schemaVersion: 1,
        id: "demo-forecast-invoiced-2026",
        versionNumber: 1,
        scenario: "base",
        snapshotKind: "month_end",
        asOfDate: "2026-08-31",
        startsOn: "2026-09-01",
        endsOn,
        actualBasis: "invoiced",
        currency: "VND",
        reason: "NAAI demo forecast",
      },
      key: "forecast-invoiced-create",
    });
  const components = await request("/forecast-versions/demo-forecast-invoiced-2026/components");
  if (!components.data.items.some((item) => item.kind === "opening_cash"))
    await request("/forecast-versions/demo-forecast-invoiced-2026/components", {
      method: "POST",
      body: {
        schemaVersion: 1,
        id: "demo-forecast-opening-cash",
        section: "cash",
        kind: "opening_cash",
        direction: "increase",
        // Current PostgreSQL date decoding shifts this DATE by the +07 runtime offset.
        // Use the API-observed as-of date until the runtime date codec is corrected.
        scheduledOn: "2026-08-30",
        amountMinor: "420000000",
        probabilityBps: 10000,
        currency: "VND",
        source: { type: "bank_balance", id: "demo-bank" },
        reason: "Opening cash for retained forecast",
      },
      key: "forecast-invoiced-opening-cash",
    });
  if (!components.data.items.some((item) => item.id === "demo-forecast-pipeline"))
    await request("/forecast-versions/demo-forecast-invoiced-2026/components", {
      method: "POST",
      body: {
        schemaVersion: 1,
        id: "demo-forecast-pipeline",
        section: "revenue",
        kind: "weighted_pipeline",
        direction: "increase",
        scheduledOn: "2026-11-30",
        amountMinor: "90000000",
        probabilityBps: 7000,
        currency: "VND",
        source: {
          type: "opportunity",
          id: "demo-project-ai-opportunity",
          commercialRootType: "opportunity",
          commercialRootId: "demo-project-ai-opportunity",
        },
        reason: "Expected AI project revenue",
      },
      key: "forecast-invoiced-component",
    });
  const forecast = (await request("/forecast-versions")).data.items.find(
    (item) => item.id === "demo-forecast-invoiced-2026",
  );
  if (forecast?.state === "draft")
    await request("/forecast-versions/demo-forecast-invoiced-2026/publish", {
      method: "POST",
      body: {
        schemaVersion: 1,
        expectedResourceVersion: String(forecast.version ?? forecast.resourceVersion ?? 1),
        reason: "Publish demo forecast",
      },
      token: checkerToken,
      key: "forecast-invoiced-publish",
    });
  note("planning", "annual target and retained forecast published");
}

function buildReportRequests({ startsOn, endsOn, asOfInstant }) {
  return [
    ["trial-balance", `/reports/trial-balance?from=${startsOn}&to=${endsOn}`],
    ["general-ledger", `/reports/general-ledger?from=${startsOn}&to=${endsOn}`],
    [
      "profit-and-loss",
      `/reports/financial-statements/profit-and-loss?startsOn=${startsOn}&endsOn=${endsOn}&asOfInstant=${encodeURIComponent(asOfInstant)}&framework=TT133`,
    ],
    [
      "balance-sheet",
      `/reports/financial-statements/balance-sheet?endsOn=${endsOn}&asOfInstant=${encodeURIComponent(asOfInstant)}&framework=TT133`,
    ],
    [
      "cash-flow",
      `/reports/financial-statements/cash-flow?startsOn=${startsOn}&endsOn=${endsOn}&asOfInstant=${encodeURIComponent(asOfInstant)}&framework=TT133`,
    ],
    [
      "vat-reconciliation",
      `/reports/tax/vat-reconciliation?startsOn=${startsOn}&endsOn=${endsOn}&asOfInstant=${encodeURIComponent(asOfInstant)}&framework=TT133`,
    ],
    [
      "expense-exceptions",
      `/reports/tax/expense-exceptions?startsOn=${startsOn}&endsOn=${endsOn}&asOfInstant=${encodeURIComponent(asOfInstant)}&framework=TT133`,
    ],
    ["ar-aging", `/reports/ar-aging?asOf=${endsOn}`],
    ["ap-aging", `/reports/ap-aging?asOf=${endsOn}`],
    [
      "project-profitability",
      `/reports/project-profitability?startsOn=${startsOn}&endsOn=${endsOn}`,
    ],
    [
      "executive-metrics",
      `/reports/executive-metrics?startsOn=${startsOn}&endsOn=${endsOn}&asOfInstant=${encodeURIComponent(asOfInstant)}&framework=TT133`,
    ],
    [
      "operating-dashboard",
      `/reports/operating-dashboard?startsOn=${startsOn}&endsOn=${endsOn}&asOfInstant=${encodeURIComponent(asOfInstant)}&framework=TT133`,
    ],
    [
      "performance-comparisons",
      `/reports/performance-comparisons?periodId=CAL-2026-10&periodBasis=calendar&actualBasis=invoiced&asOfInstant=${encodeURIComponent("2026-10-15T16:59:59.000Z")}&forecastVersionId=demo-forecast-invoiced-2026`,
    ],
  ];
}

export async function verifyDemoProjectCosts(ctx) {
  const { request, note } = ctx;
  for (const expected of [
    {
      id: "demo-expense-freelance-ui",
      amountMinor: "18000000",
      projectId: "demo-project-web",
      payeePartyId: "demo-freelancer-ui",
    },
    {
      id: "demo-expense-contract-dev-ai",
      amountMinor: "28000000",
      projectId: "demo-project-ai",
      payeePartyId: "demo-dev-contractor",
    },
  ]) {
    const expense = (await request(`/expenses/${expected.id}`)).data;
    const allocation = expense.lines?.[0]?.allocations?.[0];
    const dimensions = allocation?.dimensions ?? {};
    if (
      expense.state !== "posted" ||
      String(expense.grossMinor ?? expense.gross_minor) !== expected.amountMinor ||
      (expense.payeePartyId ?? expense.payee_party_id) !== expected.payeePartyId ||
      dimensions.projectId !== expected.projectId
    )
      throw new Error(`Demo project expense readback mismatch: ${expected.id}`);
  }
  const payroll = (await request("/journals/demo-owner-paid-payroll-120m-itemized")).data;
  const payrollLines = payroll.lines ?? [];
  const directPayroll = payrollLines.filter(
    (line) =>
      (line.accountCode ?? line.account_code) === "632-COGS" &&
      line.dimensions?.costType === "project_payroll",
  );
  const directPayrollTotal = directPayroll.reduce(
    (sum, line) => sum + BigInt(line.debitMinor ?? line.debit_minor ?? 0),
    0n,
  );
  const projectIds = new Set(directPayroll.map((line) => line.dimensions?.projectId));
  if (
    payroll.state !== "posted" ||
    directPayrollTotal !== 70000000n ||
    !projectIds.has("demo-project-web") ||
    !projectIds.has("demo-project-ai")
  )
    throw new Error("Demo itemized project payroll readback mismatch");
  note(
    "project-cost-readback",
    "posted payroll 70m across two projects plus freelance 18m and contract dev 28m verified",
  );
}

export async function verifyDemoRunway(ctx) {
  const { request, note, startsOn, endsOn, asOfInstant } = ctx;
  const metrics = (
    await request(
      `/reports/executive-metrics?startsOn=${startsOn}&endsOn=${endsOn}&asOfInstant=${encodeURIComponent(asOfInstant)}&framework=TT133`,
    )
  ).data;
  if (
    metrics.runwayStatus !== "available" ||
    metrics.averageOperatingNetCashFlowMinor !== "-24000000" ||
    metrics.netBurnMinor !== "24000000" ||
    metrics.unrestrictedCashMinor !== "261000000" ||
    metrics.runwayMonthsThousandths !== "10875"
  )
    throw new Error("Demo runway readback is not available");
  note(
    "runway-readback",
    `${metrics.runwayMonthsThousandths} thousandths of a month from cash ${metrics.unrestrictedCashMinor} and burn ${metrics.netBurnMinor}`,
  );
}

export async function verifyReports(ctx) {
  const { request, note } = ctx;
  const verification = [];
  for (const [name, path] of buildReportRequests(ctx)) {
    try {
      const response = await request(path);
      verification.push({ name, ok: true, requestId: response.requestId ?? response.request_id });
      note(`report:${name}`, "ok");
    } catch (error) {
      verification.push({ name, ok: false, error: error.payload?.error?.code ?? error.message });
      note(`report:${name}`, `failed: ${error.payload?.error?.code ?? error.message}`);
    }
  }
  return verification;
}

export async function seedSnapshotAndExports(ctx) {
  const { request, note, startsOn, endsOn, asOfInstant } = ctx;
  const snapshotId = "demo-pnl-2026";
  const snapshots = await request("/report-snapshots");
  if (!snapshots.data.items.some((item) => item.id === snapshotId))
    await request("/report-snapshots", {
      method: "POST",
      body: {
        reportKind: "profit_and_loss",
        period: { startsOn, endsOn, asOfDate: endsOn },
        dimensions: {},
        accountingBasis: "accrual",
        framework: "TT133",
        formulaVersions: { profitAndLoss: "profit-and-loss-v1" },
        request: { snapshotId, asOfInstant },
      },
      key: "snapshot-create",
    });
  const snapshot = await request(`/report-snapshots/${snapshotId}?version=1`);
  await request(`/report-snapshots/${snapshotId}/versions/1/reproduce`, { method: "POST" });
  const exports = [];
  for (const format of ["csv", "xlsx"]) {
    const created = await request("/accountant-exports", {
      method: "POST",
      body: { snapshotId, snapshotVersion: 1, reportKind: "profit_and_loss", format },
      key: `export-${format}`,
    });
    exports.push({
      format,
      id: created.data.id,
      version: created.data.version,
      downloadUrl: created.data.downloadUrl,
      contentHash: created.data.contentHash,
    });
  }
  note("exports", `snapshot ${snapshot.data.id}:1 and CSV/XLSX exports ready`);
  return { snapshot: snapshot.data, exports };
}
