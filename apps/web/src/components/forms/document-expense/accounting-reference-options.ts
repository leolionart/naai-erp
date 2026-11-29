export type FormRecordRow = Record<string, unknown>;

export type ExpenseCategoryPolicy = Readonly<{
  code: string;
  name: string;
  isActive: boolean;
  fundingTreatment: "company_funds" | "owner_paid_company_cost" | "tax_only_non_cash";
}>;

export type CatalogCategory = Readonly<{
  code: string;
  name: string;
  kind?: string;
  isActive: boolean;
  defaultAccountCode?: string;
}>;

export type FinancialAccount = Readonly<{
  id: string;
  displayName?: string;
  display_name?: string;
  currency: string;
  status: "active" | "inactive";
}>;

export const CURRENCIES = [
  { code: "VND", name: "VNĐ - Đồng Việt Nam" },
  { code: "USD", name: "USD - Đô la Mỹ" },
  { code: "EUR", name: "EUR - Euro" },
] as const;

export const ACCOUNT_CODES = [
  { code: "111", name: "111 - Tiền mặt" },
  { code: "112", name: "112 - Tiền gửi ngân hàng" },
  { code: "131", name: "131 - Phải thu của khách hàng" },
  { code: "331", name: "331 - Phải trả cho người bán" },
  { code: "3331", name: "3331 - Thuế GTGT phải nộp" },
  { code: "1331", name: "1331 - Thuế GTGT được khấu trừ" },
  { code: "511", name: "511 - Doanh thu bán hàng và dịch vụ" },
  { code: "5113", name: "5113 - Doanh thu cung cấp dịch vụ" },
  { code: "642", name: "642 - Chi phí quản lý doanh nghiệp" },
  { code: "6421", name: "6421 - Chi phí nhân viên" },
  { code: "6422", name: "6422 - Chi phí vật liệu, đồ dùng văn phòng" },
  { code: "6427", name: "6427 - Chi phí dịch vụ mua ngoài" },
  { code: "6428", name: "6428 - Chi phí bằng tiền khác" },
  { code: "3388-OWNER", name: "3388 - Phải trả chủ doanh nghiệp (chi hộ)" },
] as const;

export const FUNDING_SOURCE_OPTIONS = [
  { code: "111-CASH", name: "Quỹ tiền mặt công ty (TK 111)" },
  { code: "112-BANK", name: "Tài khoản ngân hàng công ty (TK 112)" },
  {
    code: "3388-OWNER",
    name: "Chủ doanh nghiệp chi hộ (TK 3388 — không trừ quỹ công ty)",
  },
] as const;

export function getFundingSourceLabel(counterAccountCode?: string): string {
  const code = counterAccountCode?.trim();
  if (!code) return "Chưa xác định nguồn thanh toán";
  if (code === "111" || code.startsWith("111-")) return FUNDING_SOURCE_OPTIONS[0].name;
  if (code === "112" || code.startsWith("112-")) return FUNDING_SOURCE_OPTIONS[1].name;
  if (code === "3388" || code.startsWith("3388-")) return FUNDING_SOURCE_OPTIONS[2].name;
  if (code === "331" || code.startsWith("331-")) {
    return "Công nợ nhà cung cấp (TK 331 — chưa trừ quỹ công ty)";
  }
  return `Tài khoản đối ứng ${code}`;
}

export const TAX_CODES = [
  { code: "VAT10", name: "VAT 10%" },
  { code: "VAT8", name: "VAT 8%" },
  { code: "VAT5", name: "VAT 5%" },
  { code: "VAT0", name: "VAT 0%" },
  { code: "NONE", name: "Không chịu thuế" },
] as const;
