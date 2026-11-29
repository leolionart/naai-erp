export async function seedExpense(ctx) {
  const { request, getOrNull, ensureAction, makerToken, checkerToken, note } = ctx;

  async function seedExpenseEvidence(expenseId, evidenceType) {
    const evidenceId = `${expenseId}-${evidenceType}`;
    if (!(await getOrNull(`/evidence/${evidenceId}`)))
      await request("/evidence", {
        method: "POST",
        body: {
          evidenceId,
          subjectType: "expense",
          subjectId: expenseId,
          evidenceType,
          originalFilename: `${evidenceId}.pdf`,
          declaredMediaType: "application/pdf",
          contentBase64: Buffer.from(
            `%PDF-1.7\nSynthetic ${evidenceType} for ${expenseId}`,
          ).toString("base64"),
          source: "local-demo",
        },
        key: `${evidenceId}:create`,
      });
    const evidence = await request(`/evidence/${evidenceId}`);
    const currentVersion = evidence.data.current_version ?? evidence.data.currentVersion;
    const currentEvidenceVersion = evidence.data.versions?.find(
      (item) => Number(item.version_number ?? item.versionNumber) === Number(currentVersion),
    );
    if ((currentEvidenceVersion?.review_state ?? currentEvidenceVersion?.reviewState) === "pending")
      await request(`/evidence/${evidenceId}/review`, {
        method: "POST",
        body: {
          state: "accepted",
          reason: `Accepted synthetic ${evidenceType}`,
          reference: `NAAI-DEMO-${evidenceType.toUpperCase()}`,
        },
        token: checkerToken,
        key: `${evidenceId}:accept`,
      });
  }

  async function seedReviewedExpense({ id, input, reviews, evidenceTypes = [] }) {
    if (!(await getOrNull(`/expenses/${id}`)))
      await request("/expenses", {
        method: "POST",
        body: { id, ...input },
        key: `${id}:create`,
      });
    await ensureAction("/expenses", id, "submit", ["draft"], makerToken);
    for (const evidenceType of evidenceTypes) await seedExpenseEvidence(id, evidenceType);
    let detail = await request(`/expenses/${id}`);
    for (const [axis, state, eligibleMinor] of reviews) {
      const current = detail.data.lines?.[0]?.[`${axis}_state`] ?? detail.data[`${axis}_state`];
      if (!current || current === "unreviewed")
        await request(`/expenses/${id}/review`, {
          method: "POST",
          body: {
            axis,
            lineNumber: 1,
            state,
            eligibleMinor,
            reason: `NAAI demo ${axis} review`,
          },
          token: checkerToken,
          key: `${id}:review:${axis}`,
        });
      detail = await request(`/expenses/${id}`);
    }
    await ensureAction("/expenses", id, "approve", ["submitted"], checkerToken);
    await ensureAction("/expenses", id, "post", ["approved"], checkerToken);
  }

  await seedReviewedExpense({
    id: "demo-expense-office",
    input: {
      expenseClass: "non_documented",
      payeePartyId: "demo-supplier-a",
      expenseDate: "2026-07-20",
      businessPurpose: "Chi phí văn phòng do chủ doanh nghiệp chi hộ",
      currency: "VND",
      netMinor: "3000000",
      vatMinor: "0",
      grossMinor: "3000000",
      counterAccountCode: "3388-OWNER",
      lines: [
        {
          description: "Vật tư văn phòng",
          netMinor: "3000000",
          vatMinor: "0",
          grossMinor: "3000000",
          postingAccountCode: "642-OPEX",
          allocations: [
            {
              id: "office",
              amountMinor: "3000000",
              dimensions: { costCenter: "GENERAL", projectId: "demo-project-web" },
            },
          ],
        },
      ],
    },
    reviews: [
      ["management", "valid", "0"],
      ["cit", "ineligible", "0"],
      ["vat", "ineligible", "0"],
    ],
  });
  await seedReviewedExpense({
    id: "demo-expense-freelance-ui",
    input: {
      expenseClass: "contract_backed",
      payeePartyId: "demo-freelancer-ui",
      expenseDate: "2026-07-28",
      businessPurpose: "Thuê freelancer hoàn thiện UI và design system cho dự án website An Phát",
      currency: "VND",
      netMinor: "18000000",
      vatMinor: "0",
      grossMinor: "18000000",
      counterAccountCode: "3388-OWNER",
      lines: [
        {
          description: "Freelance UI/UX theo hợp đồng khoán việc",
          netMinor: "18000000",
          vatMinor: "0",
          grossMinor: "18000000",
          postingAccountCode: "632-COGS",
          allocations: [
            {
              id: "freelance-ui-web",
              amountMinor: "18000000",
              dimensions: {
                costCenter: "GENERAL",
                projectId: "demo-project-web",
                costType: "freelancer",
              },
            },
          ],
        },
      ],
    },
    reviews: [
      ["management", "valid", "0"],
      ["cit", "eligible", "18000000"],
      ["vat", "ineligible", "0"],
    ],
    evidenceTypes: ["contract", "acceptance"],
  });
  await seedReviewedExpense({
    id: "demo-expense-contract-dev-ai",
    input: {
      expenseClass: "contract_backed",
      payeePartyId: "demo-dev-contractor",
      expenseDate: "2026-08-03",
      businessPurpose: "Thuê dev backend tích hợp dữ liệu và API cho dự án Trợ lý AI Bình Minh",
      currency: "VND",
      netMinor: "28000000",
      vatMinor: "0",
      grossMinor: "28000000",
      counterAccountCode: "3388-OWNER",
      lines: [
        {
          description: "Dev backend theo hợp đồng cộng tác dự án",
          netMinor: "28000000",
          vatMinor: "0",
          grossMinor: "28000000",
          postingAccountCode: "632-COGS",
          allocations: [
            {
              id: "contract-dev-ai",
              amountMinor: "28000000",
              dimensions: {
                costCenter: "GENERAL",
                projectId: "demo-project-ai",
                costType: "contract_dev",
              },
            },
          ],
        },
      ],
    },
    reviews: [
      ["management", "valid", "0"],
      ["cit", "eligible", "28000000"],
      ["vat", "ineligible", "0"],
    ],
    evidenceTypes: ["contract", "acceptance"],
  });
  note(
    "expense",
    "office, freelance UI and contract backend-dev costs posted with project allocations",
  );
}
