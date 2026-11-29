export async function seedProjectEconomics(ctx) {
  const { request, getOrNull, ensureVersionedAction, makerToken, checkerToken, note } = ctx;
  for (const budget of [
    {
      id: "demo-budget-web-v1",
      projectId: "demo-project-web",
      versionNumber: 1,
      kind: "baseline",
      currency: "VND",
      effectiveOn: "2026-01-05",
      lines: [
        {
          id: "web-revenue",
          category: "revenue",
          amountMinor: "180000000",
          note: "Giá trị hợp đồng",
        },
        {
          id: "web-vendor",
          category: "vendor",
          amountMinor: "45000000",
          note: "Mua ngoài trực tiếp",
        },
        { id: "web-labor", category: "labor", amountMinor: "35000000", note: "Nhân công dự án" },
        {
          id: "web-overhead",
          category: "overhead",
          amountMinor: "15000000",
          note: "Chi phí chung phân bổ",
        },
      ],
      reason: "Ngân sách cơ sở dự án website",
    },
    {
      id: "demo-budget-ai-v1",
      projectId: "demo-project-ai",
      versionNumber: 1,
      kind: "baseline",
      currency: "VND",
      effectiveOn: "2026-03-05",
      lines: [
        {
          id: "ai-revenue",
          category: "revenue",
          amountMinor: "120000000",
          note: "Giá trị hợp đồng",
        },
        {
          id: "ai-vendor",
          category: "vendor",
          amountMinor: "25000000",
          note: "Hạ tầng và dịch vụ ngoài",
        },
        { id: "ai-labor", category: "labor", amountMinor: "30000000", note: "Nhân công dự án" },
        {
          id: "ai-overhead",
          category: "overhead",
          amountMinor: "12000000",
          note: "Chi phí chung phân bổ",
        },
      ],
      reason: "Ngân sách cơ sở dự án trợ lý AI",
    },
  ]) {
    if (!(await getOrNull(`/project-budgets/${budget.id}`)))
      await request("/project-budgets", {
        method: "POST",
        body: { schemaVersion: 1, ...budget },
        key: `${budget.id}:create`,
      });
    await ensureVersionedAction("project-budgets", budget.id, "submit", ["draft"], makerToken);
    await ensureVersionedAction(
      "project-budgets",
      budget.id,
      "approve",
      ["submitted"],
      checkerToken,
    );
  }

  const evidenceId = "demo-evidence-web-acceptance";
  if (!(await getOrNull(`/evidence/${evidenceId}`)))
    await request("/evidence", {
      method: "POST",
      body: {
        evidenceId,
        subjectType: "milestone",
        subjectId: "demo-milestone-web-design",
        evidenceType: "client_acceptance",
        originalFilename: "demo-nghiem-thu-website.pdf",
        declaredMediaType: "application/pdf",
        contentBase64: Buffer.from("%PDF-1.7\nSynthetic local demo acceptance evidence").toString(
          "base64",
        ),
        source: "local-demo",
      },
      key: `${evidenceId}:create`,
    });

  const policy = {
    schemaVersion: 1,
    id: "demo-recognition-policy-web",
    projectId: "demo-project-web",
    versionNumber: 1,
    method: "milestone",
    effectiveFrom: "2026-01-01",
    currency: "VND",
    contractValueMinor: "180000000",
    revenueAccountCode: "511-REV",
    contractAssetAccountCode: "131-AR",
    contractLiabilityAccountCode: "3387-DEFERRED",
    evidenceRequired: true,
    reason: "Ghi nhận doanh thu theo mốc nghiệm thu hợp đồng",
  };
  if (!(await getOrNull(`/recognition-policies/${policy.id}`)))
    await request("/recognition-policies", {
      method: "POST",
      body: policy,
      key: `${policy.id}:create`,
    });
  await ensureVersionedAction("recognition-policies", policy.id, "submit", ["draft"], makerToken);
  await ensureVersionedAction(
    "recognition-policies",
    policy.id,
    "approve",
    ["submitted"],
    checkerToken,
  );

  const acceptance = {
    schemaVersion: 1,
    id: "demo-acceptance-web-design",
    milestoneId: "demo-milestone-web-design",
    acceptedAmountMinor: "80000000",
    effectiveOn: "2026-07-25",
    evidenceIds: [evidenceId],
    reason: "Khách hàng nghiệm thu giai đoạn thiết kế và nền tảng",
  };
  if (!(await getOrNull(`/milestone-acceptances/${acceptance.id}`)))
    await request("/milestone-acceptances", {
      method: "POST",
      body: acceptance,
      key: `${acceptance.id}:create`,
    });
  await ensureVersionedAction(
    "milestone-acceptances",
    acceptance.id,
    "submit",
    ["draft"],
    makerToken,
  );
  await ensureVersionedAction(
    "milestone-acceptances",
    acceptance.id,
    "accept",
    ["submitted"],
    checkerToken,
  );

  const recognition = {
    schemaVersion: 1,
    id: "demo-recognition-web-design",
    projectId: "demo-project-web",
    policyId: policy.id,
    milestoneAcceptanceId: acceptance.id,
    effectiveOn: "2026-07-25",
    amountMinor: "80000000",
    currency: "VND",
    evidenceIds: [evidenceId],
    reason: "Ghi nhận doanh thu phần công việc đã nghiệm thu",
  };
  if (!(await getOrNull(`/revenue-recognition-events/${recognition.id}`)))
    await request("/revenue-recognition-events", {
      method: "POST",
      body: recognition,
      key: `${recognition.id}:create`,
    });
  await ensureVersionedAction(
    "revenue-recognition-events",
    recognition.id,
    "submit",
    ["draft"],
    makerToken,
  );
  await ensureVersionedAction(
    "revenue-recognition-events",
    recognition.id,
    "approve",
    ["submitted"],
    checkerToken,
  );
  await ensureVersionedAction(
    "revenue-recognition-events",
    recognition.id,
    "post",
    ["approved"],
    checkerToken,
  );
  note("project-economics", "contracts, milestones, approved budgets and posted recognition ready");
}
