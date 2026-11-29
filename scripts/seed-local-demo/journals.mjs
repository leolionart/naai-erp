export async function seedJournals(ctx) {
  const { request, getOrNull, checkerToken, note } = ctx;

  async function seedJournal(id, date, description, lines) {
    let journal = await getOrNull(`/journals/${id}`);
    if (!journal) {
      await request("/journals", {
        method: "POST",
        body: { id, journalDate: date, description, currency: "VND", lines },
        key: `${id}:create`,
      });
      journal = await request(`/journals/${id}`);
    }
    if (journal.data.state === "draft")
      await request(`/journals/${id}/approve`, {
        method: "POST",
        body: { reason: "Independent local demo review" },
        token: checkerToken,
        key: `${id}:approve`,
      });
    journal = await request(`/journals/${id}`);
    if (journal.data.state === "approved")
      await request(`/journals/${id}/post`, {
        method: "POST",
        body: { reason: "Post local demo journal" },
        key: `${id}:post`,
      });
  }

  async function reverseJournalIfPosted(id, reversalDate, reversalJournalId, reason) {
    const journal = await getOrNull(`/journals/${id}`);
    if (journal?.data.state === "posted")
      await request(`/journals/${id}/reverse`, {
        method: "POST",
        body: { reason, reversalDate, reversalJournalId },
        key: `${id}:reverse`,
      });
  }

  await seedJournal(
    "demo-recognition-reclass",
    "2026-07-25",
    "Phân loại riêng tài sản hợp đồng khỏi công nợ hóa đơn",
    [
      {
        accountCode: "1368-CONTRACT",
        debitMinor: "80000000",
        dimensions: {
          projectId: "demo-project-web",
          recognitionEventId: "demo-recognition-web-design",
        },
      },
      {
        accountCode: "131-AR",
        creditMinor: "80000000",
        dimensions: {
          projectId: "demo-project-web",
          recognitionEventId: "demo-recognition-web-design",
        },
      },
    ],
  );
  await seedJournal("demo-opening-capital", "2026-01-02", "Vốn ban đầu của chủ doanh nghiệp", [
    { accountCode: "112-BANK", debitMinor: "300000000", dimensions: { source: "owner" } },
    { accountCode: "411-CAPITAL", creditMinor: "300000000", dimensions: { source: "owner" } },
  ]);
  await seedJournal("demo-owner-loan", "2026-03-01", "Chủ doanh nghiệp chuyển tiền vào công ty", [
    { accountCode: "112-BANK", debitMinor: "50000000", dimensions: { partyId: "demo-owner" } },
    { accountCode: "341-LOAN", creditMinor: "50000000", dimensions: { partyId: "demo-owner" } },
  ]);
  await seedJournal("demo-equipment", "2026-04-10", "Mua thiết bị phục vụ dự án", [
    {
      accountCode: "211-EQUIP",
      debitMinor: "30000000",
      dimensions: { projectId: "demo-project-web" },
    },
    {
      accountCode: "112-BANK",
      creditMinor: "30000000",
      dimensions: { projectId: "demo-project-web" },
    },
  ]);
  await reverseJournalIfPosted(
    "demo-owner-withdrawal",
    "2026-09-16",
    "demo-owner-withdrawal-reversal",
    "Replace the earlier small withdrawal with the complete owner-current-account demo case",
  );
  await reverseJournalIfPosted(
    "demo-owner-custody-withdrawal-90m",
    "2026-09-21",
    "demo-owner-custody-withdrawal-90m-reversal",
    "Move the owner-current-account demo case into the active August dashboard cutoff",
  );
  await reverseJournalIfPosted(
    "demo-owner-paid-payroll-120m",
    "2026-09-22",
    "demo-owner-paid-payroll-120m-reversal",
    "Move the owner-paid payroll demo case into the active August dashboard cutoff",
  );
  await reverseJournalIfPosted(
    "demo-owner-paid-payroll-120m-current",
    "2026-08-06",
    "demo-owner-paid-payroll-120m-current-reversal",
    "Replace the aggregate payroll line with project-attributed payroll detail",
  );
  await seedJournal(
    "demo-owner-custody-withdrawal-90m-current",
    "2026-08-05",
    "Chủ doanh nghiệp rút 90 triệu từ ngân hàng công ty để giữ và chi hộ",
    [
      {
        accountCode: "3388-OWNER",
        debitMinor: "90000000",
        dimensions: { partyId: "demo-owner", ownerMovement: "company_cash_held_by_owner" },
      },
      {
        accountCode: "112-BANK",
        creditMinor: "90000000",
        dimensions: { partyId: "demo-owner", ownerMovement: "company_cash_held_by_owner" },
      },
    ],
  );
  await seedJournal(
    "demo-owner-paid-payroll-120m-itemized",
    "2026-08-06",
    "Chủ doanh nghiệp dùng tiền đang giữ và tiền cá nhân trả lương đội ngũ tháng 8",
    [
      {
        accountCode: "632-COGS",
        debitMinor: "35000000",
        dimensions: {
          partyId: "demo-dev-contractor",
          projectId: "demo-project-web",
          costCenter: "GENERAL",
          costType: "project_payroll",
          ownerMovement: "owner_paid_company_payroll",
        },
      },
      {
        accountCode: "632-COGS",
        debitMinor: "35000000",
        dimensions: {
          partyId: "demo-dev-contractor",
          projectId: "demo-project-ai",
          costCenter: "GENERAL",
          costType: "project_payroll",
          ownerMovement: "owner_paid_company_payroll",
        },
      },
      {
        accountCode: "642-OPEX",
        debitMinor: "50000000",
        dimensions: {
          partyId: "demo-owner",
          costCenter: "GENERAL",
          costType: "shared_payroll",
          ownerMovement: "owner_paid_company_payroll",
        },
      },
      {
        accountCode: "3388-OWNER",
        creditMinor: "120000000",
        dimensions: { partyId: "demo-owner", ownerMovement: "owner_paid_company_payroll" },
      },
    ],
  );
  for (const [month, date] of [
    ["10", "2026-10-25"],
    ["11", "2026-11-25"],
    ["12", "2026-12-25"],
  ])
    await seedJournal(
      `demo-operating-burn-2026-${month}`,
      date,
      `Chi phí vận hành định kỳ tháng ${month}/2026`,
      [
        {
          accountCode: "642-OPEX",
          debitMinor: "12000000",
          dimensions: { costCenter: "GENERAL", costType: "team_payroll", period: `2026-${month}` },
        },
        {
          accountCode: "642-OPEX",
          debitMinor: "6000000",
          dimensions: {
            costCenter: "GENERAL",
            costType: "workspace_rent",
            period: `2026-${month}`,
          },
        },
        {
          accountCode: "642-OPEX",
          debitMinor: "4000000",
          dimensions: {
            costCenter: "GENERAL",
            costType: "cloud_and_tools",
            period: `2026-${month}`,
          },
        },
        {
          accountCode: "642-OPEX",
          debitMinor: "2000000",
          dimensions: { costCenter: "GENERAL", costType: "marketing", period: `2026-${month}` },
        },
        {
          accountCode: "112-BANK",
          creditMinor: "24000000",
          dimensions: {
            costCenter: "GENERAL",
            cashFlowPurpose: "operating_burn",
            period: `2026-${month}`,
          },
        },
      ],
    );
  note(
    "journals",
    "opening capital, owner funding, itemized payroll and three months of operating burn posted",
  );
}
