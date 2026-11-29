import type { PoolClient } from "pg";
import type { BankingContext } from "./banking.types.js";
import type { PgBankingStore } from "./pg-banking.store.js";

export async function replayOperation(
  this: PgBankingStore,
  client: PoolClient,
  org: string,
  key: string,
  hash: string,
) {
  await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`${org}:${key}`]);
  const result = await client.query<{
    request_hash: string;
    response_body: Record<string, unknown>;
  }>(
    `select request_hash,response_body from api_idempotency_records
       where organization_id=$1 and idempotency_key=$2 for update`,
    [org, key],
  );
  if (!result.rows[0]) return undefined;
  if (result.rows[0].request_hash !== hash) throw new Error("IDEMPOTENCY_CONFLICT");
  return result.rows[0].response_body;
}

export function saveOperation(
  this: PgBankingStore,
  client: PoolClient,
  org: string,
  key: string,
  operation: string,
  hash: string,
  response: unknown,
) {
  return client.query(
    `insert into api_idempotency_records
       (organization_id,idempotency_key,operation,request_hash,response_body) values($1,$2,$3,$4,$5)`,
    [org, key, operation, hash, response],
  );
}

export function auditOperation(
  this: PgBankingStore,
  client: PoolClient,
  context: BankingContext,
  id: string,
  resourceType: string,
  resourceKey: string,
  action: string,
  version: bigint,
  before: unknown,
  after: unknown,
) {
  return client.query(
    `insert into resource_audit_events
       (organization_id,id,resource_type,resource_key,resource_version,action,actor_id,
        correlation_id,before_state,after_state) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      context.organizationId,
      id,
      resourceType,
      resourceKey,
      version.toString(),
      action,
      context.actorId,
      context.correlationId,
      before,
      after,
    ],
  );
}

export function outboxOperation(
  this: PgBankingStore,
  client: PoolClient,
  context: BankingContext,
  id: string,
  aggregateType: string,
  aggregateId: string,
  eventType: string,
  payload: unknown,
) {
  return client.query(
    `insert into outbox_events
       (organization_id,id,aggregate_type,aggregate_id,event_type,schema_version,payload,correlation_id)
       values($1,$2,$3,$4,$5,1,$6,$7)`,
    [
      context.organizationId,
      id,
      aggregateType,
      aggregateId,
      eventType,
      payload,
      context.correlationId,
    ],
  );
}
