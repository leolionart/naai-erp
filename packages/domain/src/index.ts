export const DOMAIN_PACKAGE = "@naai-erp/domain" as const;
export * from "./index-exports-1.js";
export * from "./index-exports-2.js";
export * from "./index-exports-3.js";
export * from "./index-exports-4.js";

export type OrganizationScoped = Readonly<{
  organizationId: string;
}>;
