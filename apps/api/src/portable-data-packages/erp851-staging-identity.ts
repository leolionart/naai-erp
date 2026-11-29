import { createHash } from "node:crypto";
import { canonicalJson } from "@naai-erp/domain";
import {
  ERP851_CONVERTER_VERSION,
  type Erp851ReviewedAccountMapping,
} from "./erp851-staging-types.js";

export const sha256 = (value: Buffer | string) => createHash("sha256").update(value).digest("hex");

export const required = (value: string, name: string) => {
  if (!value) throw new Error(`ERP851_MAPPING_REQUIRED:${name}`);
  return value;
};
export const packageIdFromSha = (
  sourceSha: string,
  organizationId: string,
  mapping: Erp851ReviewedAccountMapping | undefined,
) => {
  const hex = sha256(
    `${sourceSha}:${organizationId}:portable-data-package-v1:converter-${ERP851_CONVERTER_VERSION}:${canonicalJson((mapping ?? { mode: "safe" }) as never)}`,
  ).slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
};
