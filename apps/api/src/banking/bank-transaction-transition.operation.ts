import type { PoolClient } from "pg";
import { randomUUID } from "node:crypto";
import type { BankingContext } from "./banking.types.js";
import type { PgBankingStore } from "./pg-banking.store.js";
import { sha256 } from "./pg-banking.store.shared.js";

export async function transitionTransactionOperation(
  this: PgBankingStore,
  context: BankingContext,
  id: string,
  action: "ignore" | "mark-needs-review",
  reason: string,
  key: string,
) {
  const requestHash = sha256(JSON.stringify({ id, action, reason }));
  const client = await this.pool.connect();
  try {
    await client.query("begin");
    const replay = await this.replay(client, context.organizationId, key, requestHash);
    if (replay) {
      await client.query("rollback");
      return { ...replay, idempotencyReplayed: true };
    }
    const current = await client.query<{ state: string; version: string }>(
      `select state,version::text from bank_transactions
         where organization_id=$1 and id=$2 for update`,
      [context.organizationId, id],
    );
    if (!current.rows[0]) throw new Error("RESOURCE_NOT_FOUND");
    const next = action === "ignore" ? "ignored" : "needs_review";
    const allowed =
      (action === "ignore" && ["imported", "needs_review"].includes(current.rows[0].state)) ||
      (action === "mark-needs-review" && ["imported", "ignored"].includes(current.rows[0].state));
    if (!allowed) throw new Error("INVALID_BANK_TRANSACTION_TRANSITION");
    const version = BigInt(current.rows[0].version) + 1n;
    await client.query(
      `update bank_transactions set state=$3,version=version+1,updated_at=now()
         where organization_id=$1 and id=$2`,
      [context.organizationId, id, next],
    );
    const eventId = randomUUID();
    const auditEventId = randomUUID();
    const outboxEventId = randomUUID();
    await client.query(
      `insert into bank_transaction_events
         (organization_id,id,transaction_id,action,from_state,to_state,actor_id,reason,correlation_id)
         values($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        context.organizationId,
        eventId,
        id,
        action,
        current.rows[0].state,
        next,
        context.actorId,
        reason,
        context.correlationId,
      ],
    );
    await this.audit(
      client,
      context,
      auditEventId,
      "bank_transaction",
      id,
      action,
      version,
      { state: current.rows[0].state },
      { state: next, reason },
    );
    await this.outbox(
      client,
      context,
      outboxEventId,
      "bank_transaction",
      id,
      `bank_transaction.${next}`,
      { transactionId: id, state: next, reason },
    );
    const response = {
      transactionId: id,
      state: next,
      resourceVersion: version.toString(),
      eventId,
      auditEventId,
      outboxEventId,
      idempotencyReplayed: false,
      nextActions: next === "needs_review" ? ["get", "ignore"] : ["get"],
    };
    await this.save(
      client,
      context.organizationId,
      key,
      `banking:transaction:${action}`,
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

export async function assertPostingPeriodAllowedOperation(
  this: PgBankingStore,
  client: PoolClient,
  context: BankingContext,
  postingDate: string,
) {
  const periods = await client.query<{ state: string }>(
    `select state from fiscal_periods
       where organization_id=$1 and $2::date between starts_on and ends_on
       order by fiscal_year,period_number limit 2`,
    [context.organizationId, postingDate],
  );
  if (periods.rows.length === 0) throw new Error("FISCAL_PERIOD_NOT_FOUND");
  if (periods.rows.length > 1) throw new Error("FISCAL_PERIOD_AMBIGUOUS");
  if (periods.rows[0]!.state === "hard_locked") throw new Error("PERIOD_HARD_LOCKED");
  if (periods.rows[0]!.state === "soft_locked") {
    const policy = await client.query<{ soft_lock_posting_roles: string[] }>(
      `select soft_lock_posting_roles from accounting_workflow_policies
         where organization_id=$1`,
      [context.organizationId],
    );
    const roles = policy.rows[0]?.soft_lock_posting_roles ?? ["owner", "finance_admin"];
    if (!context.roles.some((role) => roles.includes(role))) throw new Error("PERIOD_SOFT_LOCKED");
  }
}
