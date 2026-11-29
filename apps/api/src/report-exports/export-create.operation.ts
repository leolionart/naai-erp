import { createHash, randomUUID } from "node:crypto";
import { type SnapshotRow } from "./report-export-list.queries.js";
import { createAccountantExportManifest, type ReportSnapshot } from "@naai-erp/domain";
import type { ExportInput, ReportExportContext } from "./report-export.types.js";
import type { PgReportExportStore } from "./pg-report-export.store.js";
import { type ExportRow, hash, iso } from "./pg-report-export.store.shared.js";

export async function createExportOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  input: ExportInput,
  key: string,
): Promise<unknown> {
  const snapshotRaw = await this.rawSnapshot(c, input.snapshotId, input.snapshotVersion);
  if (snapshotRaw.report_kind !== input.reportKind) throw new Error("VALIDATION_FAILED");
  const snapshot = this.snapshotContract(snapshotRaw),
    workbook = await this.workbook(c, snapshot),
    manifest = createAccountantExportManifest(workbook, input.format);
  const rendered =
    input.format === "csv"
      ? Buffer.from(this.csv(workbook.sheets), "utf8")
      : await this.xlsx(workbook);
  const contentHash = createHash("sha256").update(rendered).digest("hex"),
    operation = `accountant-export:create:${key}`,
    requestHash = hash(input);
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
      if (replay.rows[0].request_hash !== requestHash) throw new Error("IDEMPOTENCY_CONFLICT");
      await client.query("rollback");
      return { ...replay.rows[0].response_body, idempotencyReplayed: true };
    }
    const duplicate = await client.query(
      `select * from accountant_exports where organization_id=$1 and snapshot_id=$2 and snapshot_version=$3 and format=$4 and content_hash=$5`,
      [c.organizationId, input.snapshotId, input.snapshotVersion, input.format, contentHash],
    );
    let row: ExportRow;
    if (duplicate.rows[0]) row = duplicate.rows[0] as ExportRow;
    else {
      const id = randomUUID(),
        filename = `${input.reportKind}-${snapshot.period.asOfDate}-v${snapshot.version}.${input.format}`,
        media =
          input.format === "csv"
            ? "text/csv; charset=utf-8"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      const inserted = await client.query(
        `insert into accountant_exports(organization_id,id,version,snapshot_id,snapshot_version,format,label,manifest,content,content_hash,size_bytes,media_type,filename,generated_by) values($1,$2,1,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning *`,
        [
          c.organizationId,
          id,
          input.snapshotId,
          input.snapshotVersion,
          input.format,
          `${input.reportKind} ${snapshot.period.asOfDate}`,
          manifest,
          rendered,
          contentHash,
          rendered.length,
          media,
          filename,
          c.actorId,
        ],
      );
      row = inserted.rows[0] as ExportRow;
      await this.audit(client, c, "accountant_export", id, 1, "generate", null, {
        snapshotId: input.snapshotId,
        snapshotVersion: input.snapshotVersion,
        contentHash,
        workbookHash: manifest.workbookHash,
        isFinal: manifest.isFinal,
      });
    }
    const response = { ...(await this.exportContract(c, row)), idempotencyReplayed: false };
    await client.query(
      `insert into api_idempotency_records(organization_id,idempotency_key,operation,request_hash,response_body) values($1,$2,'accountant-export:create',$3,$4)`,
      [c.organizationId, operation, requestHash, response],
    );
    await client.query("commit");
    return response;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}
export async function downloadExportOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  id: string,
  version: number,
) {
  const r = await this.pool.query<ExportRow>(
    `select * from accountant_exports where organization_id=$1 and id=$2 and version=$3`,
    [c.organizationId, id, version],
  );
  if (!r.rows[0]) throw new Error("RESOURCE_NOT_FOUND");
  if (!r.rows[0].content) throw new Error("EXPORT_CONTENT_PRUNED");
  return {
    content: r.rows[0].content,
    mediaType: r.rows[0].media_type,
    filename: r.rows[0].filename,
  };
}

export async function supersedeExportOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  id: string,
  version: number,
  reason: string,
  key: string,
): Promise<unknown> {
  const operation = `accountant-export:supersede:${id}:${version}:${key}`,
    requestHash = hash({ id, version, reason });
  const client = await this.pool.connect();
  try {
    await client.query("begin");
    const replay = await client.query<{
      request_hash: string;
      response_body: Record<string, unknown>;
    }>(
      `select request_hash,response_body from api_idempotency_records where organization_id=$1 and idempotency_key=$2 for update`,
      [c.organizationId, operation],
    );
    if (replay.rows[0]) {
      if (replay.rows[0].request_hash !== requestHash) throw new Error("IDEMPOTENCY_CONFLICT");
      await client.query("rollback");
      return { ...replay.rows[0].response_body, idempotencyReplayed: true };
    }
    const before = await client.query(
      `select state from accountant_exports where organization_id=$1 and id=$2 and version=$3 for update`,
      [c.organizationId, id, version],
    );
    if (!before.rows[0]) throw new Error("RESOURCE_NOT_FOUND");
    if (before.rows[0].state !== "generated") throw new Error("INVALID_STATE_TRANSITION");
    const updated = await client.query(
      `update accountant_exports set state='superseded',superseded_by=$4,superseded_at=now(),supersede_reason=$5 where organization_id=$1 and id=$2 and version=$3 returning *`,
      [c.organizationId, id, version, c.actorId, reason.trim()],
    );
    await this.audit(
      client,
      c,
      "accountant_export",
      id,
      version,
      "supersede",
      { state: "generated" },
      { state: "superseded", reason: reason.trim() },
    );
    const response = {
      ...(await this.exportContract(c, updated.rows[0] as ExportRow)),
      idempotencyReplayed: false,
    };
    await client.query(
      `insert into api_idempotency_records(organization_id,idempotency_key,operation,request_hash,response_body) values($1,$2,'accountant-export:supersede',$3,$4)`,
      [c.organizationId, operation, requestHash, response],
    );
    await client.query("commit");
    return response;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

export async function rawSnapshotOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  id: string,
  version: number,
) {
  const r = await this.pool.query(
    `select *,period_starts_on::text period_starts_on,period_ends_on::text period_ends_on
       from report_snapshots where organization_id=$1 and id=$2 and version=$3`,
    [c.organizationId, id, version],
  );
  if (!r.rows[0]) throw new Error("RESOURCE_NOT_FOUND");
  return r.rows[0] as SnapshotRow;
}
export async function exportContractOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  r: ExportRow,
): Promise<Record<string, unknown>> {
  const snapshot = (await this.getSnapshot(c, r.snapshot_id, r.snapshot_version)) as ReportSnapshot;
  return {
    schemaVersion: 1,
    id: r.id,
    version: Number(r.version),
    snapshotId: r.snapshot_id,
    snapshotVersion: Number(r.snapshot_version),
    snapshot,
    format: r.format,
    workbookHash: String(r.manifest.workbookHash),
    contentHash: r.content_hash,
    sizeBytes: String(r.size_bytes),
    mediaType: r.media_type,
    filename: r.filename,
    state: r.state,
    isFinal: Boolean(r.manifest.isFinal),
    createdAt: iso(r.generated_at),
    createdBy: r.generated_by,
    contentAvailable: r.content !== null,
    downloadUrl: `/api/v1/organizations/${encodeURIComponent(c.organizationId)}/accountant-exports/${encodeURIComponent(r.id)}/versions/${r.version}/download`,
  };
}
