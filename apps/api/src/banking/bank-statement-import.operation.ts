import { randomUUID } from "node:crypto";
import type { BankingContext, ImportBankStatementInput } from "./banking.types.js";
import type { PgBankingStore } from "./pg-banking.store.js";
import { type ParsedBankRow, type NormalizedBankRow, sha256 } from "./pg-banking.store.shared.js";

export async function importStatementOperation(
  this: PgBankingStore,
  context: BankingContext,
  input: ImportBankStatementInput,
  key: string,
) {
  const requestHash = sha256(JSON.stringify(input));
  const contentSha256 = sha256(input.csvText);
  const client = await this.pool.connect();
  try {
    await client.query("begin");
    const replay = await this.replay(client, context.organizationId, key, requestHash);
    if (replay) {
      await client.query("rollback");
      return { ...replay, idempotencyReplayed: true };
    }
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [
      `${context.organizationId}:${input.financialAccountId}:${contentSha256}`,
    ]);
    const account = await client.query<{ status: string; currency: string }>(
      `select status,currency from financial_accounts
         where organization_id=$1 and id=$2 for update`,
      [context.organizationId, input.financialAccountId],
    );
    if (!account.rows[0]) throw new Error("RESOURCE_NOT_FOUND");
    if (account.rows[0].status !== "active") throw new Error("FINANCIAL_ACCOUNT_INACTIVE");
    const prior = await client.query<{
      id: string;
      row_count: number;
      imported_count: number;
      duplicate_count: number;
      rejected_count: number;
    }>(
      `select id,row_count,imported_count,duplicate_count,rejected_count from bank_statement_imports
         where organization_id=$1 and financial_account_id=$2 and content_sha256=$3`,
      [context.organizationId, input.financialAccountId, contentSha256],
    );
    if (prior.rows[0]) {
      const previous = prior.rows[0];
      const response = {
        importId: previous.id,
        duplicateFile: true,
        rowCount: previous.row_count,
        importedCount: previous.imported_count,
        duplicateCount: previous.duplicate_count,
        rejectedCount: previous.rejected_count,
        idempotencyReplayed: false,
        nextActions: ["get", "list-transactions"],
      };
      await this.save(
        client,
        context.organizationId,
        key,
        "banking:statement:import",
        requestHash,
        response,
      );
      await client.query("commit");
      return response;
    }
    const rows = this.parseCsv(input.csvText);
    if (rows.length > 10_000) throw new Error("BANK_IMPORT_TOO_LARGE");
    const importId = input.id ?? randomUUID();
    const results: Array<{
      rowNumber: number;
      raw: ParsedBankRow;
      rawSha256: string;
      outcome: "imported" | "duplicate" | "rejected";
      errorCodes: string[];
      transactionId?: string;
    }> = [];
    const auditEventIds: string[] = [];
    const outboxEventIds: string[] = [];
    for (const [index, raw] of rows.entries()) {
      const rowNumber = index + 1;
      const rawSha256 = sha256(JSON.stringify(raw));
      let normalized: NormalizedBankRow;
      try {
        normalized = this.normalizeRow(raw, input.columnMapping, account.rows[0].currency);
      } catch (error) {
        results.push({
          rowNumber,
          raw,
          rawSha256,
          outcome: "rejected",
          errorCodes: [error instanceof Error ? error.message : "BANK_IMPORT_ROW_INVALID"],
        });
        continue;
      }
      await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [
        `${context.organizationId}:${input.financialAccountId}:${normalized.fingerprint}`,
      ]);
      const existing = await client.query<{ id: string }>(
        `select id from bank_transactions where organization_id=$1 and financial_account_id=$2
           and (fingerprint=$3 or ($4::text is not null and provider_transaction_id=$4))`,
        [
          context.organizationId,
          input.financialAccountId,
          normalized.fingerprint,
          normalized.providerTransactionId ?? null,
        ],
      );
      if (existing.rows[0]) {
        results.push({
          rowNumber,
          raw,
          rawSha256,
          outcome: "duplicate",
          errorCodes: [],
          transactionId: existing.rows[0].id,
        });
        continue;
      }
      const transactionId = randomUUID();
      const state = normalized.formulaRisk ? "needs_review" : "imported";
      const normalizedPayload = {
        ...normalized,
        fingerprintVersion: 1,
        normalizationSchemaVersion: 1,
      };
      await client.query(
        `insert into bank_transactions
           (organization_id,id,financial_account_id,provider_transaction_id,fingerprint,
            booking_date,value_date,amount_minor,currency,reference,description,counterparty_name,state)
           values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          context.organizationId,
          transactionId,
          input.financialAccountId,
          normalized.providerTransactionId ?? null,
          normalized.fingerprint,
          normalized.bookingDate,
          normalized.valueDate ?? null,
          normalized.amountMinor,
          normalized.currency,
          normalized.reference ?? null,
          normalized.description,
          normalized.counterpartyName ?? null,
          state,
        ],
      );
      await client.query(
        `insert into bank_transaction_normalizations
           (organization_id,transaction_id,version,adapter_id,adapter_version,schema_version,
            normalized_payload,normalized_sha256,created_by)
           values($1,$2,1,$3,$4,1,$5,$6,$7)`,
        [
          context.organizationId,
          transactionId,
          input.adapterId,
          input.adapterVersion,
          normalizedPayload,
          sha256(JSON.stringify(normalizedPayload)),
          context.actorId,
        ],
      );
      const auditEventId = randomUUID();
      const outboxEventId = randomUUID();
      auditEventIds.push(auditEventId);
      outboxEventIds.push(outboxEventId);
      await this.audit(
        client,
        context,
        auditEventId,
        "bank_transaction",
        transactionId,
        "import",
        1n,
        null,
        {
          state,
          financialAccountId: input.financialAccountId,
          fingerprint: normalized.fingerprint,
        },
      );
      await this.outbox(
        client,
        context,
        outboxEventId,
        "bank_transaction",
        transactionId,
        "bank_transaction.imported",
        { transactionId, financialAccountId: input.financialAccountId, state },
      );
      results.push({
        rowNumber,
        raw,
        rawSha256,
        outcome: "imported",
        errorCodes: normalized.formulaRisk ? ["CSV_FORMULA_RISK"] : [],
        transactionId,
      });
    }
    const importedCount = results.filter((row) => row.outcome === "imported").length;
    const duplicateCount = results.filter((row) => row.outcome === "duplicate").length;
    const rejectedCount = results.filter((row) => row.outcome === "rejected").length;
    await client.query(
      `insert into bank_statement_imports
         (organization_id,id,financial_account_id,adapter_id,adapter_version,source_filename,
          content_sha256,row_count,imported_count,duplicate_count,rejected_count,created_by,correlation_id)
         values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        context.organizationId,
        importId,
        input.financialAccountId,
        input.adapterId,
        input.adapterVersion,
        input.filename,
        contentSha256,
        results.length,
        importedCount,
        duplicateCount,
        rejectedCount,
        context.actorId,
        context.correlationId,
      ],
    );
    for (const result of results)
      await client.query(
        `insert into bank_statement_import_rows
           (organization_id,import_id,row_number,raw_payload,raw_sha256,outcome,error_codes,transaction_id)
           values($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          context.organizationId,
          importId,
          result.rowNumber,
          result.raw,
          result.rawSha256,
          result.outcome,
          JSON.stringify(result.errorCodes),
          result.transactionId ?? null,
        ],
      );
    const importAuditEventId = randomUUID();
    await this.audit(
      client,
      context,
      importAuditEventId,
      "bank_statement_import",
      importId,
      "create",
      1n,
      null,
      {
        financialAccountId: input.financialAccountId,
        rowCount: results.length,
        importedCount,
        duplicateCount,
        rejectedCount,
      },
    );
    const response = {
      importId,
      duplicateFile: false,
      rowCount: results.length,
      importedCount,
      duplicateCount,
      rejectedCount,
      rows: results.map(({ raw: _raw, rawSha256: _hash, ...result }) => result),
      auditEventId: importAuditEventId,
      transactionAuditEventIds: auditEventIds,
      outboxEventIds,
      idempotencyReplayed: false,
      nextActions: ["get", "list-transactions"],
    };
    await this.save(
      client,
      context.organizationId,
      key,
      "banking:statement:import",
      requestHash,
      response,
    );
    await client.query("commit");
    return response;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function dryRunImportOperation(
  this: PgBankingStore,
  organizationId: string,
  input: ImportBankStatementInput,
) {
  const account = await this.pool.query<{ status: string; currency: string }>(
    `select status,currency from financial_accounts where organization_id=$1 and id=$2`,
    [organizationId, input.financialAccountId],
  );
  if (!account.rows[0]) throw new Error("RESOURCE_NOT_FOUND");
  if (account.rows[0].status !== "active") throw new Error("FINANCIAL_ACCOUNT_INACTIVE");
  const rows = this.parseCsv(input.csvText);
  if (rows.length > 10_000) throw new Error("BANK_IMPORT_TOO_LARGE");
  const outcomes: Array<Record<string, unknown> & { valid: boolean }> = [];
  const seenFingerprints = new Set<string>();
  const seenProviderIds = new Set<string>();
  for (const [index, raw] of rows.entries()) {
    try {
      const normalized = this.normalizeRow(raw, input.columnMapping, account.rows[0]!.currency);
      const existing = await this.pool.query<{ id: string }>(
        `select id from bank_transactions where organization_id=$1 and financial_account_id=$2
           and (fingerprint=$3 or ($4::text is not null and provider_transaction_id=$4)) limit 1`,
        [
          organizationId,
          input.financialAccountId,
          normalized.fingerprint,
          normalized.providerTransactionId ?? null,
        ],
      );
      const duplicate =
        existing.rows.length > 0 ||
        seenFingerprints.has(normalized.fingerprint) ||
        (normalized.providerTransactionId !== undefined &&
          seenProviderIds.has(normalized.providerTransactionId));
      seenFingerprints.add(normalized.fingerprint);
      if (normalized.providerTransactionId) seenProviderIds.add(normalized.providerTransactionId);
      outcomes.push({
        rowNumber: index + 1,
        valid: true,
        outcome: duplicate ? "duplicate" : normalized.formulaRisk ? "needs_review" : "imported",
        errorCodes: normalized.formulaRisk ? ["CSV_FORMULA_RISK"] : [],
        normalized,
        ...(existing.rows[0] ? { existingTransactionId: existing.rows[0].id } : {}),
      });
    } catch (error) {
      outcomes.push({
        rowNumber: index + 1,
        valid: false,
        outcome: "rejected",
        errorCodes: [error instanceof Error ? error.message : "BANK_IMPORT_ROW_INVALID"],
      });
    }
  }
  return {
    valid: outcomes.every((row) => row.valid),
    rowCount: outcomes.length,
    acceptedCount: outcomes.filter((row) => row.valid).length,
    duplicateCount: outcomes.filter((row) => row.outcome === "duplicate").length,
    rejectedCount: outcomes.filter((row) => !row.valid).length,
    rows: outcomes,
    mutationCount: 0,
  };
}
