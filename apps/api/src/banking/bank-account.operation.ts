import { randomUUID } from "node:crypto";
import type { BankingContext, CreateFinancialAccountInput } from "./banking.types.js";
import { ensureDefaultCashAccountLedger } from "./owner-custody-banking.js";
import type { PgBankingStore } from "./pg-banking.store.js";
import { sha256, canonicalText } from "./pg-banking.store.shared.js";

export async function createAccountOperation(
  this: PgBankingStore,
  context: BankingContext,
  input: CreateFinancialAccountInput,
  key: string,
) {
  const requestHash = sha256(JSON.stringify(input));
  const client = await this.pool.connect();
  try {
    await client.query("begin");
    const replay = await this.replay(client, context.organizationId, key, requestHash);
    if (replay) {
      await client.query("rollback");
      return { ...replay, idempotencyReplayed: true };
    }
    const resolvedLedgerCode = await ensureDefaultCashAccountLedger(
      client,
      context.organizationId,
      input.code,
      input.ledgerAccountCode,
      context.actorId,
    );
    const ledger = await client.query<{ root_type: string }>(
      "select root_type from accounts where organization_id=$1 and code=$2",
      [context.organizationId, resolvedLedgerCode],
    );
    if (ledger.rows[0]?.root_type !== "asset") throw new Error("BANK_LEDGER_ACCOUNT_INVALID");
    const id = input.id ?? randomUUID();
    const identityHash = input.accountIdentity
      ? sha256(
          `${input.bankCode?.trim().toUpperCase() ?? ""}:${canonicalText(input.accountIdentity)}`,
        )
      : null;
    await client.query(
      `insert into financial_accounts
         (organization_id,id,code,kind,display_name,currency,ledger_account_code,bank_code,
          masked_identifier,account_identity_hash,created_by,updated_by)
         values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11)`,
      [
        context.organizationId,
        id,
        input.code.trim(),
        input.kind,
        input.displayName.trim(),
        input.currency,
        resolvedLedgerCode,
        input.bankCode?.trim().toUpperCase() ?? null,
        input.maskedIdentifier?.trim() ?? null,
        identityHash,
        context.actorId,
      ],
    );
    const auditEventId = randomUUID();
    const outboxEventId = randomUUID();
    const after = {
      id,
      code: input.code.trim(),
      kind: input.kind,
      status: "active",
      currency: input.currency,
    };
    await this.audit(
      client,
      context,
      auditEventId,
      "financial_account",
      id,
      "create",
      1n,
      null,
      after,
    );
    await this.outbox(
      client,
      context,
      outboxEventId,
      "financial_account",
      id,
      "financial_account.created",
      after,
    );
    const response = {
      accountId: id,
      status: "active",
      resourceVersion: "1",
      auditEventId,
      outboxEventId,
      idempotencyReplayed: false,
      nextActions: ["get", "import", "deactivate"],
    };
    await this.save(
      client,
      context.organizationId,
      key,
      "banking:account:create",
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

export async function deactivateAccountOperation(
  this: PgBankingStore,
  context: BankingContext,
  id: string,
  reason: string,
  key: string,
) {
  const requestHash = sha256(JSON.stringify({ id, reason }));
  const client = await this.pool.connect();
  try {
    await client.query("begin");
    const replay = await this.replay(client, context.organizationId, key, requestHash);
    if (replay) {
      await client.query("rollback");
      return { ...replay, idempotencyReplayed: true };
    }
    const current = await client.query<{ status: string; version: string }>(
      `select status,version::text from financial_accounts
         where organization_id=$1 and id=$2 for update`,
      [context.organizationId, id],
    );
    if (!current.rows[0]) throw new Error("RESOURCE_NOT_FOUND");
    if (current.rows[0].status === "inactive") throw new Error("FINANCIAL_ACCOUNT_INACTIVE");
    const version = BigInt(current.rows[0].version) + 1n;
    await client.query(
      `update financial_accounts set status='inactive',version=version+1,updated_by=$3,updated_at=now()
         where organization_id=$1 and id=$2`,
      [context.organizationId, id, context.actorId],
    );
    const auditEventId = randomUUID();
    const outboxEventId = randomUUID();
    await this.audit(
      client,
      context,
      auditEventId,
      "financial_account",
      id,
      "deactivate",
      version,
      { status: "active" },
      { status: "inactive", reason },
    );
    await this.outbox(
      client,
      context,
      outboxEventId,
      "financial_account",
      id,
      "financial_account.deactivated",
      { accountId: id, reason },
    );
    const response = {
      accountId: id,
      status: "inactive",
      resourceVersion: version.toString(),
      auditEventId,
      outboxEventId,
      idempotencyReplayed: false,
      nextActions: ["get"],
    };
    await this.save(
      client,
      context.organizationId,
      key,
      "banking:account:deactivate",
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
