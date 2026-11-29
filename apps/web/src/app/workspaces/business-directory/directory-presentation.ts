export type DirectoryKind = "customers" | "projects";
export type DirectoryRow = Record<string, unknown>;
export type DirectoryPage = Readonly<{ items: readonly DirectoryRow[]; nextCursor?: string }>;

export const PROJECT_STATES = [
  { value: "planned", label: "Dự kiến" },
  { value: "active", label: "Đang triển khai" },
  { value: "on_hold", label: "Tạm dừng" },
  { value: "completed", label: "Hoàn thành" },
  { value: "closed", label: "Đã đóng" },
] as const;

export const rowValue = (row: DirectoryRow, key: string) => String(row[key] ?? "");

export const formatDirectoryMoney = (amount: string, currency = "VND") => {
  try {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency }).format(BigInt(amount));
  } catch {
    return amount || "—";
  }
};

export const formatDateOnly = (input: string) => {
  if (!input) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const date = new Date(input);
  return Number.isNaN(date.getTime())
    ? input
    : date.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
};

export const masterDataKey = (id: string) =>
  btoa(JSON.stringify({ id })).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

export const projectStateLabel = (state: string) =>
  (PROJECT_STATES.find((item) => item.value === state)?.label ?? state) || "—";

export const directoryCardValue = (input: unknown, fallback = "Chưa cập nhật") => {
  const normalized = String(input ?? "").trim();
  return normalized || fallback;
};

export const projectPeriodLabel = (project: DirectoryRow) => {
  const startsOn = rowValue(project, "starts_on");
  const endsOn = rowValue(project, "ends_on");
  if (!startsOn && !endsOn) return "Chưa xác định thời gian";
  return `${startsOn ? formatDateOnly(startsOn) : "Chưa rõ"} – ${endsOn ? formatDateOnly(endsOn) : "Đang tiếp diễn"}`;
};

export const digitsOnly = (input: string) => input.replace(/[^0-9]/g, "");

export const formatInteger = (input: string) => {
  const digits = digitsOnly(input);
  if (!digits) return "";
  try {
    return new Intl.NumberFormat("vi-VN").format(BigInt(digits));
  } catch {
    return input;
  }
};
