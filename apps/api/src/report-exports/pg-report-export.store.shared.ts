import { createHash } from "node:crypto";
import { jsonSafe } from "./report-export-list.queries.js";
import { canonicalJson, type WorkbookCell } from "@naai-erp/domain";

export type ExportRow = Record<string, unknown> & {
  id: string;
  version: number;
  snapshot_id: string;
  snapshot_version: number;
  format: "csv" | "xlsx";
  state: "generated" | "superseded";
  manifest: Record<string, unknown>;
  content: Buffer | null;
  content_hash: string;
  size_bytes: string;
  media_type: string;
  filename: string;
  generated_by: string;
  generated_at: Date | string;
};

export const hash = (value: unknown) =>
  createHash("sha256")
    .update(canonicalJson(jsonSafe(value)))
    .digest("hex");
export const iso = (value: Date | string) => new Date(value).toISOString();
export const isoDate = (value: Date | string) => String(value).slice(0, 10);
export const cell = (value: unknown, format: WorkbookCell["format"] = "text"): WorkbookCell => ({
  value:
    value == null
      ? null
      : typeof value === "number" || typeof value === "boolean"
        ? value
        : String(value),
  format,
});
export const normalizeZipTimestamps = (input: Buffer) => {
  const output = Buffer.from(input);
  let eocd = -1;
  for (let offset = output.length - 22; offset >= Math.max(0, output.length - 65_557); offset -= 1)
    if (output.readUInt32LE(offset) === 0x06054b50) {
      eocd = offset;
      break;
    }
  if (eocd < 0) throw new Error("Generated XLSX ZIP directory is invalid");
  const entryCount = output.readUInt16LE(eocd + 10);
  let centralOffset = output.readUInt32LE(eocd + 16);
  for (let entry = 0; entry < entryCount; entry += 1) {
    if (output.readUInt32LE(centralOffset) !== 0x02014b50)
      throw new Error("Generated XLSX ZIP entry is invalid");
    const localOffset = output.readUInt32LE(centralOffset + 42);
    if (output.readUInt32LE(localOffset) !== 0x04034b50)
      throw new Error("Generated XLSX ZIP local entry is invalid");
    for (const timestampOffset of [centralOffset + 12, localOffset + 10]) {
      output.writeUInt16LE(0, timestampOffset);
      output.writeUInt16LE(0x21, timestampOffset + 2);
    }
    centralOffset +=
      46 +
      output.readUInt16LE(centralOffset + 28) +
      output.readUInt16LE(centralOffset + 30) +
      output.readUInt16LE(centralOffset + 32);
  }
  return output;
};
