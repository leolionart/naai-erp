export async function seedBanking(ctx) {
  const { request, note } = ctx;
  for (const account of [
    {
      id: "demo-bank",
      code: "VCB-DEMO",
      kind: "bank",
      displayName: "VCB - tài khoản công ty demo",
      currency: "VND",
      ledgerAccountCode: "112-BANK",
      bankCode: "VCB",
      maskedIdentifier: "******2026",
      accountIdentity: "NAAI-DEMO-2026",
    },
    {
      id: "demo-cash",
      code: "CASH-COMPANY",
      kind: "cash",
      displayName: "Quỹ tiền mặt demo",
      currency: "VND",
      ledgerAccountCode: "111-CASH",
      maskedIdentifier: "CASH",
      accountIdentity: "NAAI-CASH-DEMO",
    },
    {
      id: "demo-owner-custody-cash",
      code: "CASH-OWNER-CUSTODY",
      kind: "cash",
      displayName: "Quỹ tiền mặt do chủ giữ",
      currency: "VND",
      ledgerAccountCode: "111-OWNER-CUSTODY",
      maskedIdentifier: "OWNER-CASH",
      accountIdentity: "NAAI-OWNER-CUSTODY-CASH",
    },
  ]) {
    const listed = await request("/banking/accounts");
    if (!listed.data.items.some((item) => (item.id ?? item.accountId) === account.id))
      await request("/banking/accounts", {
        method: "POST",
        body: account,
        key: `bank-account:${account.id}`,
      });
  }
  const csvText = [
    "provider_transaction_id,booking_date,value_date,amount_minor,currency,reference,description,counterparty",
    "DEMO-BANK-RECEIPT-001,2026-06-20,2026-06-20,110000000,VND,NAAI-DEMO-S001,Khách hàng thanh toán,Công ty An Phát",
    "DEMO-BANK-FEE-001,2026-06-20,2026-06-20,-220000,VND,FEE-001,Phí ngân hàng,VCB",
  ].join("\n");
  const imports = await request("/banking/imports");
  if (!imports.data.items?.some((item) => item.id === "demo-bank-import")) {
    const input = {
      id: "demo-bank-import",
      financialAccountId: "demo-bank",
      adapterId: "generic-csv",
      adapterVersion: 1,
      filename: "naai-demo-bank-2026.csv",
      csvText,
    };
    await request("/banking/imports/dry-run", { method: "POST", body: input });
    await request("/banking/imports", { method: "POST", body: input, key: "bank-import" });
  }
  for (const movementImport of [
    {
      id: "demo-bank-cash-movements",
      financialAccountId: "demo-bank",
      filename: "naai-demo-bank-cash-movements-2026.csv",
      csvText: [
        "provider_transaction_id,booking_date,value_date,amount_minor,currency,reference,description,counterparty",
        "DEMO-BANK-TO-CASH-OUT,2026-07-01,2026-07-01,-10000000,VND,RUT-QUY-001,Rút tiền ngân hàng nhập quỹ,NAAI Studio",
        "DEMO-CASH-TO-BANK-IN,2026-07-15,2026-07-15,3000000,VND,NOP-NGAN-HANG-001,Nộp tiền mặt vào ngân hàng,NAAI Studio",
      ].join("\n"),
    },
    {
      id: "demo-cash-bank-movements",
      financialAccountId: "demo-cash",
      filename: "naai-demo-cash-bank-movements-2026.csv",
      csvText: [
        "provider_transaction_id,booking_date,value_date,amount_minor,currency,reference,description,counterparty",
        "DEMO-BANK-TO-CASH-IN,2026-07-01,2026-07-01,10000000,VND,RUT-QUY-001,Nhập quỹ từ tài khoản ngân hàng,NAAI Studio",
        "DEMO-CASH-TO-BANK-OUT,2026-07-15,2026-07-15,-3000000,VND,NOP-NGAN-HANG-001,Xuất quỹ nộp vào ngân hàng,NAAI Studio",
      ].join("\n"),
    },
  ]) {
    if (!imports.data.items?.some((item) => item.id === movementImport.id)) {
      const input = {
        ...movementImport,
        adapterId: "generic-csv",
        adapterVersion: 1,
      };
      await request("/banking/imports/dry-run", { method: "POST", body: input });
      await request("/banking/imports", {
        method: "POST",
        body: input,
        key: `bank-import:${movementImport.id}`,
      });
    }
  }
  const transactions = await request("/banking/transactions");
  const receipt = transactions.data.items.find(
    (item) =>
      item.provider_transaction_id === "DEMO-BANK-RECEIPT-001" ||
      item.providerTransactionId === "DEMO-BANK-RECEIPT-001",
  );
  if (receipt && !["reconciled", "ignored"].includes(receipt.state)) {
    const transactionId = receipt.id ?? receipt.transactionId;
    if (!["suggested", "matched"].includes(receipt.state))
      await request(`/banking/transactions/${transactionId}/suggest`, {
        method: "POST",
        body: { schemaVersion: 1 },
        key: "receipt-suggest",
      });
    await request(`/banking/transactions/${transactionId}/match`, {
      method: "POST",
      body: {
        schemaVersion: 1,
        baseAmountMinor: "110000000",
        allocations: [
          {
            targetType: "commercial_document",
            targetId: "demo-sale-paid",
            targetAmountMinor: "110000000",
            targetCurrency: "VND",
            baseAmountMinor: "110000000",
          },
        ],
        adjustments: [],
      },
      key: "receipt-match",
    });
    await request(`/banking/transactions/${transactionId}/reconcile`, {
      method: "POST",
      body: { schemaVersion: 1, reason: "NAAI demo customer receipt" },
      key: "receipt-reconcile",
    });
  }
  const providerId = (item) => item.provider_transaction_id ?? item.providerTransactionId;
  const transactionByProviderId = new Map(
    transactions.data.items.map((item) => [providerId(item), item.id ?? item.transactionId]),
  );
  const transfers = await request("/banking/internal-transfers");
  for (const transfer of [
    {
      id: "demo-transfer-bank-to-cash",
      sourceTransactionId: transactionByProviderId.get("DEMO-BANK-TO-CASH-OUT"),
      destinationTransactionId: transactionByProviderId.get("DEMO-BANK-TO-CASH-IN"),
      principalAmountMinor: "10000000",
      reason: "Rút tiền từ VCB nhập quỹ tiền mặt",
    },
    {
      id: "demo-transfer-cash-to-bank",
      sourceTransactionId: transactionByProviderId.get("DEMO-CASH-TO-BANK-OUT"),
      destinationTransactionId: transactionByProviderId.get("DEMO-CASH-TO-BANK-IN"),
      principalAmountMinor: "3000000",
      reason: "Nộp tiền mặt từ quỹ vào VCB",
    },
  ]) {
    if (!transfer.sourceTransactionId || !transfer.destinationTransactionId)
      throw new Error(`Missing demo internal-transfer legs for ${transfer.id}`);
    if (!transfers.data.items?.some((item) => item.id === transfer.id))
      await request("/banking/internal-transfers", {
        method: "POST",
        body: {
          schemaVersion: 1,
          ...transfer,
          basePrincipalAmountMinor: transfer.principalAmountMinor,
          currency: "VND",
          transitAccountId: "113-TRANSIT",
          postingMode: "direct",
        },
        key: `internal-transfer:${transfer.id}`,
      });
  }
  note(
    "banking",
    "company bank/cash accounts, customer receipt and two reconciled internal cash movements ready",
  );
}
