export async function seedDocuments(ctx) {
  const { request, getOrNull, ensureAction, makerToken, checkerToken, note, year } = ctx;

  async function seedDocument(input, lifecycle) {
    if (!(await getOrNull(`/commercial-documents/${input.id}`)))
      await request("/commercial-documents", {
        method: "POST",
        body: input,
        key: `${input.id}:create`,
      });
    for (const [action, states, token] of lifecycle)
      await ensureAction("/commercial-documents", input.id, action, states, token);
  }

  const line = (
    id,
    description,
    net,
    tax,
    projectId,
    primaryAccountCode,
    taxAccountCode,
    taxCode,
    taxState,
  ) => ({
    description,
    quantity: "1",
    unitPriceMinor: net,
    netMinor: net,
    taxMinor: tax,
    grossMinor: String(BigInt(net) + BigInt(tax)),
    primaryAccountCode,
    taxAccountCode,
    taxCode,
    allocations: [
      {
        id,
        amountMinor: net,
        dimensions: {
          projectId,
          costCenter: "GENERAL",
          serviceLine: "WEB",
          ...(taxState ? { taxState } : {}),
        },
      },
    ],
  });
  await seedDocument(
    {
      id: "demo-sale-paid",
      type: "sales_invoice",
      documentNumber: "NAAI-DEMO-S001",
      series: "DM",
      fiscalYear: year,
      partyId: "demo-client-a",
      documentDate: "2026-06-05",
      dueDate: "2026-07-05",
      currency: "VND",
      netMinor: "100000000",
      taxMinor: "10000000",
      grossMinor: "110000000",
      controlAccountCode: "131-AR",
      lines: [
        line(
          "sale-paid-line",
          "Phát triển website",
          "100000000",
          "10000000",
          "demo-project-web",
          "511-REV",
          "3331-VAT",
          "VAT10_OUT",
        ),
      ],
    },
    [
      ["validate", ["draft"], makerToken],
      ["issue", ["validated"], makerToken],
    ],
  );
  await seedDocument(
    {
      id: "demo-sale-unpaid",
      type: "sales_invoice",
      documentNumber: "NAAI-DEMO-S002",
      series: "DM",
      fiscalYear: year,
      partyId: "demo-client-b",
      documentDate: "2026-10-10",
      dueDate: "2026-11-10",
      currency: "VND",
      netMinor: "60000000",
      taxMinor: "6000000",
      grossMinor: "66000000",
      controlAccountCode: "131-AR",
      lines: [
        line(
          "sale-unpaid-line",
          "Triển khai trợ lý AI",
          "60000000",
          "6000000",
          "demo-project-ai",
          "511-REV",
          "3331-VAT",
          "VAT10_OUT",
        ),
      ],
    },
    [
      ["validate", ["draft"], makerToken],
      ["issue", ["validated"], makerToken],
    ],
  );
  await seedDocument(
    {
      id: "demo-purchase-unpaid",
      type: "purchase_invoice",
      documentNumber: "SUP-DEMO-001",
      fiscalYear: year,
      partyId: "demo-supplier-a",
      documentDate: "2026-08-12",
      dueDate: "2026-09-12",
      currency: "VND",
      netMinor: "40000000",
      taxMinor: "4000000",
      grossMinor: "44000000",
      controlAccountCode: "331-AP",
      lines: [
        line(
          "purchase-line",
          "Thuê ngoài phát triển",
          "40000000",
          "4000000",
          "demo-project-web",
          "632-COGS",
          "1331-VAT",
          "VAT10_IN",
          "eligible",
        ),
      ],
    },
    [
      ["capture", ["draft"], makerToken],
      ["verify", ["captured"], makerToken],
      ["approve", ["verified"], checkerToken],
      ["post", ["approved"], makerToken],
    ],
  );
  await seedDocument(
    {
      id: "demo-sale-overdue",
      type: "sales_invoice",
      documentNumber: "NAAI-DEMO-S003",
      series: "DM",
      fiscalYear: year,
      partyId: "demo-client-b",
      documentDate: "2026-07-01",
      dueDate: "2026-07-31",
      currency: "VND",
      netMinor: "20000000",
      taxMinor: "2000000",
      grossMinor: "22000000",
      controlAccountCode: "131-AR",
      lines: [
        line(
          "sale-overdue-line",
          "Tư vấn và thiết lập pilot AI",
          "20000000",
          "2000000",
          "demo-project-ai",
          "511-REV",
          "3331-VAT",
          "VAT10_OUT",
        ),
      ],
    },
    [
      ["validate", ["draft"], makerToken],
      ["issue", ["validated"], makerToken],
    ],
  );
  await seedDocument(
    {
      id: "demo-sale-current",
      type: "sales_invoice",
      documentNumber: "NAAI-DEMO-S004",
      series: "DM",
      fiscalYear: year,
      partyId: "demo-client-a",
      documentDate: "2026-08-01",
      dueDate: "2026-08-20",
      currency: "VND",
      netMinor: "30000000",
      taxMinor: "3000000",
      grossMinor: "33000000",
      controlAccountCode: "131-AR",
      lines: [
        line(
          "sale-current-line",
          "Bàn giao chức năng quản trị nội dung",
          "30000000",
          "3000000",
          "demo-project-web",
          "511-REV",
          "3331-VAT",
          "VAT10_OUT",
        ),
      ],
    },
    [
      ["validate", ["draft"], makerToken],
      ["issue", ["validated"], makerToken],
    ],
  );
  await seedDocument(
    {
      id: "demo-purchase-overdue",
      type: "purchase_invoice",
      documentNumber: "SUP-DEMO-002",
      fiscalYear: year,
      partyId: "demo-supplier-a",
      documentDate: "2026-07-01",
      dueDate: "2026-07-31",
      currency: "VND",
      netMinor: "20000000",
      taxMinor: "2000000",
      grossMinor: "22000000",
      controlAccountCode: "331-AP",
      lines: [
        line(
          "purchase-overdue-line",
          "Dịch vụ triển khai dữ liệu AI",
          "20000000",
          "2000000",
          "demo-project-ai",
          "632-COGS",
          "1331-VAT",
          "VAT10_IN",
          "eligible",
        ),
      ],
    },
    [
      ["capture", ["draft"], makerToken],
      ["verify", ["captured"], makerToken],
      ["approve", ["verified"], checkerToken],
      ["post", ["approved"], makerToken],
    ],
  );
  note("documents", "paid, current unpaid, overdue sales and posted purchase invoice cases ready");
}
