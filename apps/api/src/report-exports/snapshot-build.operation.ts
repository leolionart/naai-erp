import { randomUUID } from "node:crypto";
import { jsonSafe, type SnapshotRow } from "./report-export-list.queries.js";
import {
  verifySnapshotReproduction,
  type SnapshotMapping,
  type SnapshotUnresolvedItem,
} from "@naai-erp/domain";
import { type StatementQuery } from "../financial-statements/financial-statement.types.js";
import type { ReportExportContext, SnapshotInput } from "./report-export.types.js";
import { pruneGeneratedExportContent } from "./export-retention.js";
import type { PgReportExportStore } from "./pg-report-export.store.js";
import { hash, isoDate } from "./pg-report-export.store.shared.js";

export function queryOperation(this: PgReportExportStore, input: SnapshotInput): StatementQuery {
  const raw = input.request;
  const endsOn = input.period.endsOn ?? input.period.asOfDate;
  const startsOn = input.period.startsOn;
  const at = String(raw.asOfInstant ?? `${input.period.asOfDate}T23:59:59.999Z`);
  return {
    ...(startsOn ? { startsOn } : {}),
    endsOn,
    asOfInstant: at,
    framework: (input.framework ?? raw.framework ?? "TT133") as "TT133" | "TT200",
    basis: (raw.basis ?? (input.accountingBasis.includes("cash") ? "cash" : "accrual")) as
      "accrual" | "cash",
    dimensions: input.dimensions ?? {},
  };
}
export async function runOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  input: SnapshotInput,
) {
  const q = this.query(input);
  if (input.reportKind === "tax_expense_review")
    return jsonSafe(await this.reports.expenseExceptions(c, q, "all")) as Record<string, unknown>;
  const kind = input.reportKind === "direct_cash_flow" ? "cash_flow" : input.reportKind;
  return jsonSafe(await this.reports.report(c, kind, q)) as Record<string, unknown>;
}
export function metadataOperation(
  this: PgReportExportStore,
  input: SnapshotInput,
  result: Record<string, unknown>,
) {
  const cutoff = (
    result.ledgerCutoff && typeof result.ledgerCutoff === "object" ? result.ledgerCutoff : undefined
  ) as Record<string, unknown> | undefined;
  const sourceFingerprint = String(
    cutoff?.sourceFingerprint ?? result.sourceFingerprint ?? hash(result),
  );
  const ledgerCutoff = {
    throughDate: String(cutoff?.throughDate ?? input.period.asOfDate),
    maxPostedAt: String(
      cutoff?.maxPostedAt ?? input.request.asOfInstant ?? `${input.period.asOfDate}T23:59:59.999Z`,
    ),
    journalCount: Number(cutoff?.journalCount ?? 0),
    lineCount: Number(cutoff?.lineCount ?? result.sourceLineCount ?? 0),
    sourceFingerprint,
  };
  const mapping = (result.mappingVersion ?? {}) as Record<string, unknown>;
  const mapId = mapping.id && mapping.version ? `${mapping.id}:${mapping.version}` : undefined;
  const unmapped = [
    ...new Set(
      [
        ...(Array.isArray(result.unmappedAccountIds) ? result.unmappedAccountIds : []),
        ...(Array.isArray(result.unmappedAccountCodes) ? result.unmappedAccountCodes : []),
      ].map(String),
    ),
  ].sort();
  const unclassified = (
    Array.isArray(result.unclassifiedJournalIds) ? result.unclassifiedJournalIds : []
  )
    .map(String)
    .sort();
  const unclassifiedRows = Array.isArray(result.unclassifiedRows)
    ? (result.unclassifiedRows as Record<string, unknown>[])
    : [];
  const unclassifiedAccounts = [
    ...new Set(
      unclassifiedRows.flatMap((row) =>
        Array.isArray(row.accountIds) ? row.accountIds.map(String) : [],
      ),
    ),
  ].sort();
  const mappings: SnapshotMapping[] = [
    ...(mapId
      ? [
          {
            sourceKey: "financial_statement_mapping",
            targetKey: input.reportKind,
            mappingVersionId: mapId,
            status: "mapped" as const,
          },
        ]
      : []),
    ...unmapped.map((sourceKey) => ({
      sourceKey,
      status: "unmapped" as const,
      reason: "No approved report mapping",
    })),
    ...unclassifiedAccounts.map((sourceKey) => ({
      sourceKey,
      status: "unmapped" as const,
      reason: "Underlying report classified this account as unresolved",
    })),
  ];
  const unresolved: SnapshotUnresolvedItem[] = [
    ...unmapped.map((source) => ({
      code: "UNMAPPED_ACCOUNT",
      severity: "critical" as const,
      sourceIds: [source],
      message: `Account ${source} is not mapped`,
    })),
    ...unclassified.map((source) => ({
      code: "UNCLASSIFIED_CASH_FLOW",
      severity: "critical" as const,
      sourceIds: [source],
      message: `Cash-flow journal ${source} is unclassified`,
    })),
    ...(Array.isArray(result.confidenceFlags)
      ? (result.confidenceFlags as Record<string, unknown>[]).map((flag) => ({
          code: String(flag.code ?? "REPORT_REVIEW_REQUIRED").toUpperCase(),
          severity: flag.severity === "warning" ? ("warning" as const) : ("critical" as const),
          sourceIds: Array.isArray(flag.sourceIds) ? flag.sourceIds.map(String) : [],
          message: String(flag.message ?? flag.code ?? "Underlying report requires review"),
        }))
      : []),
  ];
  if ((result.final === false || result.status === "review_required") && unresolved.length === 0)
    unresolved.push({
      code: "REPORT_REVIEW_REQUIRED",
      severity: "critical",
      sourceIds: [],
      message: "Underlying report controls require review",
    });
  const mappingVersions = { ...(mapId ? { financial_statement: mapId } : {}) };
  const sources = this.sourceManifest(result);
  return { ledgerCutoff, mappings, unresolved, mappingVersions, sources };
}
export function sourceManifestOperation(this: PgReportExportStore, result: unknown) {
  const found = new Set<string>();
  const visit = (v: unknown, key = "") => {
    if (Array.isArray(v)) v.forEach((x) => visit(x, key));
    else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => visit(x, k));
    else if (typeof v === "string" && /sourceid|journalid|expenseid|documentid/i.test(key))
      found.add(v);
  };
  visit(result);
  return [...found].sort().map((id) => ({ id }));
}
export async function createSnapshotOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  input: SnapshotInput,
  key: string,
): Promise<unknown> {
  const operation = `report-snapshot:create:${key}`;
  const requestBodyHash = hash(input);
  const settledReplay = await this.pool.query<{
    request_hash: string;
    response_body: Record<string, unknown>;
  }>(
    `select request_hash,response_body from api_idempotency_records
       where organization_id=$1 and idempotency_key=$2`,
    [c.organizationId, operation],
  );
  if (settledReplay.rows[0]) {
    if (settledReplay.rows[0].request_hash !== requestBodyHash)
      throw new Error("IDEMPOTENCY_CONFLICT");
    return { ...settledReplay.rows[0].response_body, idempotencyReplayed: true };
  }
  const result = await this.run(c, input),
    meta = this.metadata(input, result);
  const canonicalRequest = jsonSafe({
    ...input.request,
    reportKind: input.reportKind,
    period: input.period,
    dimensions: input.dimensions ?? {},
    accountingBasis: input.accountingBasis,
    framework: input.framework,
    formulaVersions: input.formulaVersions,
    mappingVersions: meta.mappingVersions,
  }) as Record<string, unknown>;
  const requestHash = hash(canonicalRequest),
    resultHash = hash(result);
  const client = await this.pool.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [
      `${c.organizationId}:${operation}`,
    ]);
    const replay = await client.query<{
      request_hash: string;
      response_body: Record<string, unknown>;
    }>(
      `select request_hash,response_body from api_idempotency_records where organization_id=$1 and idempotency_key=$2 for update`,
      [c.organizationId, operation],
    );
    if (replay.rows[0]) {
      if (replay.rows[0].request_hash !== requestBodyHash) throw new Error("IDEMPOTENCY_CONFLICT");
      await client.query("rollback");
      return { ...replay.rows[0].response_body, idempotencyReplayed: true };
    }
    const existing = await client.query(
      `select *,period_starts_on::text period_starts_on,period_ends_on::text period_ends_on
         from report_snapshots where organization_id=$1 and report_kind=$2 and request_hash=$3 and source_fingerprint=$4`,
      [c.organizationId, input.reportKind, requestHash, meta.ledgerCutoff.sourceFingerprint],
    );
    let row: SnapshotRow;
    if (existing.rows[0]) row = existing.rows[0] as SnapshotRow;
    else {
      const id = String(input.request.snapshotId ?? randomUUID());
      const previous = await client.query<{ id: string; version: number }>(
        `select id,version from report_snapshots where organization_id=$1 and id=$2 order by version desc limit 1`,
        [c.organizationId, id],
      );
      const version = (previous.rows[0]?.version ?? 0) + 1;
      const readiness =
        meta.mappings.every((x) => x.status === "mapped") && meta.unresolved.length === 0
          ? "final"
          : "review_required";
      const inserted = await client.query(
        `insert into report_snapshots(organization_id,id,version,previous_snapshot_id,previous_snapshot_version,report_kind,readiness,period_starts_on,period_ends_on,dimensions,accounting_basis,framework,currency,canonical_request,request_hash,canonical_result,result_hash,formula_versions,mapping_versions,ledger_cutoff,source_manifest,source_fingerprint,readiness_summary,unresolved_items,captured_by) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,(select base_currency from organizations where id=$1),$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
           returning *,period_starts_on::text period_starts_on,period_ends_on::text period_ends_on`,
        [
          c.organizationId,
          id,
          version,
          previous.rows[0]?.id ?? null,
          previous.rows[0]?.version ?? null,
          input.reportKind,
          readiness,
          input.period.startsOn ?? input.period.asOfDate,
          input.period.endsOn ?? input.period.asOfDate,
          input.dimensions ?? {},
          input.accountingBasis,
          input.framework ?? null,
          canonicalRequest,
          requestHash,
          result,
          resultHash,
          input.formulaVersions,
          meta.mappingVersions,
          meta.ledgerCutoff,
          JSON.stringify(meta.sources),
          meta.ledgerCutoff.sourceFingerprint,
          {
            mappings: meta.mappings,
            mappedCount: meta.mappings.filter((x) => x.status === "mapped").length,
            unresolvedCount: meta.unresolved.length,
          },
          JSON.stringify(meta.unresolved),
          c.actorId,
        ],
      );
      row = inserted.rows[0] as SnapshotRow;
      await this.audit(client, c, "report_snapshot", id, version, "capture", null, {
        readiness,
        snapshotHash: this.snapshotContract(row).snapshotHash,
      });
    }
    const response = { ...this.snapshotContract(row), idempotencyReplayed: false };
    await client.query(
      `insert into api_idempotency_records(organization_id,idempotency_key,operation,request_hash,response_body) values($1,$2,'report-snapshot:create',$3,$4)`,
      [c.organizationId, operation, requestBodyHash, response],
    );
    await client.query("commit");
    void pruneGeneratedExportContent(this.pool, c.organizationId).catch(() => undefined);
    return response;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}
export async function reproduceSnapshotOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  id: string,
  version: number,
): Promise<unknown> {
  const raw = await this.rawSnapshot(c, id, version),
    snapshot = this.snapshotContract(raw);
  const request = raw.canonical_request;
  const input = {
    reportKind: raw.report_kind,
    period: {
      startsOn: isoDate(raw.period_starts_on),
      endsOn: isoDate(raw.period_ends_on),
      asOfDate: isoDate(raw.period_ends_on),
    },
    dimensions: raw.dimensions,
    accountingBasis: raw.accounting_basis,
    ...(raw.framework ? { framework: raw.framework } : {}),
    formulaVersions: raw.formula_versions,
    request,
  } as SnapshotInput;
  const result = await this.run(c, input);
  return verifySnapshotReproduction(snapshot, jsonSafe(request), jsonSafe(result));
}
