export type SubscriptionRow = Record<string, unknown>;
export type SubscriptionStatus = "draft" | "active" | "paused" | "cancelled" | "expired";
export type BillingInterval = "month" | "quarter" | "year";

export type Party = Readonly<{ id: string; name: string }>;
export type Project = Readonly<{ id: string; name: string; customerPartyId: string }>;
export type ServicePlan = Readonly<{
  id: string;
  code: string;
  name: string;
  serviceLineCode?: string;
  defaultPriceMinor: string;
  currency: string;
  billingInterval: BillingInterval;
  intervalCount: string;
  billingDay: string;
  isActive: boolean;
  version?: string;
  permittedNextActions: readonly string[];
}>;
export type Subscription = Readonly<{
  id: string;
  customerPartyId: string;
  servicePlanId: string;
  projectId?: string;
  quantity: string;
  unitPriceMinor: string;
  currency: string;
  billingInterval: BillingInterval;
  intervalCount: string;
  startsOn: string;
  endsOn?: string;
  status: SubscriptionStatus;
  version?: string;
  permittedNextActions: readonly string[];
}>;

export const statusOptions = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "draft", label: "Bản nháp" },
  { value: "active", label: "Đang sử dụng" },
  { value: "paused", label: "Tạm dừng" },
  { value: "cancelled", label: "Đã hủy" },
  { value: "expired", label: "Hết hạn" },
] as const;

export const intervalOptions = [
  { value: "month", label: "Tháng" },
  { value: "quarter", label: "Quý" },
  { value: "year", label: "Năm" },
] as const;

export const rowValue = (row: SubscriptionRow, ...keys: string[]) => {
  for (const key of keys) if (row[key] !== undefined && row[key] !== null) return String(row[key]);
  return "";
};

export const rowBool = (row: SubscriptionRow, ...keys: string[]) => {
  for (const key of keys) if (row[key] !== undefined && row[key] !== null) return Boolean(row[key]);
  return false;
};

export const extractItems = (
  payload: readonly SubscriptionRow[] | { items?: readonly SubscriptionRow[] },
) =>
  Array.isArray(payload)
    ? payload
    : ((payload as { items?: readonly SubscriptionRow[] }).items ?? []);

export const labelFor = (options: readonly { value: string; label: string }[], selected: string) =>
  options.find((option) => option.value === selected)?.label ?? selected;

export const dateLabel = (date?: string) =>
  date ? new Date(`${date}T00:00:00`).toLocaleDateString("vi-VN") : "—";

export const digitsOnly = (input: string) => input.replace(/[^0-9]/g, "");

export const formatInputMoney = (input: string) => {
  const digits = digitsOnly(input);
  return digits ? new Intl.NumberFormat("vi-VN").format(BigInt(digits)) : "";
};

export function normalizePlan(row: SubscriptionRow): ServicePlan {
  return {
    id: rowValue(row, "id"),
    code: rowValue(row, "code"),
    name: rowValue(row, "name"),
    serviceLineCode: rowValue(row, "serviceLineCode", "service_line_code") || undefined,
    defaultPriceMinor: rowValue(row, "defaultUnitPriceMinor", "default_unit_price_minor") || "0",
    currency: rowValue(row, "currency") || "VND",
    billingInterval: (rowValue(
      (row.recurrence as SubscriptionRow | undefined) ?? {},
      "frequency",
    ) || "month") as BillingInterval,
    intervalCount:
      rowValue((row.recurrence as SubscriptionRow | undefined) ?? {}, "interval") || "1",
    billingDay:
      rowValue((row.recurrence as SubscriptionRow | undefined) ?? {}, "billingDay") || "1",
    isActive: rowBool(row, "active"),
    version: rowValue(row, "version", "resourceVersion", "resource_version") || undefined,
    permittedNextActions: Array.isArray(row.nextActions)
      ? row.nextActions.map(String)
      : Array.isArray(row.next_actions)
        ? row.next_actions.map(String)
        : [],
  };
}

export function normalizeSubscription(row: SubscriptionRow): Subscription {
  return {
    id: rowValue(row, "id"),
    customerPartyId: rowValue(row, "customerPartyId", "customer_party_id"),
    servicePlanId: rowValue(row, "servicePlanId", "service_plan_id"),
    projectId: rowValue(row, "projectId", "project_id") || undefined,
    quantity: rowValue(row, "quantity") || "1",
    unitPriceMinor: rowValue(row, "unitPriceMinor", "unit_price_minor") || "0",
    currency: rowValue(row, "currency") || "VND",
    billingInterval: (rowValue(
      (row.recurrenceSnapshot as SubscriptionRow | undefined) ?? {},
      "frequency",
    ) || "month") as BillingInterval,
    intervalCount:
      rowValue((row.recurrenceSnapshot as SubscriptionRow | undefined) ?? {}, "interval") || "1",
    startsOn: rowValue(row, "startsOn", "starts_on"),
    endsOn: rowValue(row, "endsOn", "ends_on") || undefined,
    status: (rowValue(row, "lifecycle") || "draft") as SubscriptionStatus,
    version: rowValue(row, "version", "resourceVersion", "resource_version") || undefined,
    permittedNextActions: Array.isArray(row.nextActions)
      ? row.nextActions.map(String)
      : Array.isArray(row.next_actions)
        ? row.next_actions.map(String)
        : [],
  };
}

export function actionsFor(subscription: Subscription) {
  if (subscription.permittedNextActions.length)
    return subscription.permittedNextActions.filter(
      (action) => !["update", "schedule-preview", "expire"].includes(action),
    );
  if (subscription.status === "draft") return ["activate"];
  if (subscription.status === "active") return ["pause", "cancel"];
  if (subscription.status === "paused") return ["resume", "cancel"];
  return [];
}

export const actionLabel = (action: string) =>
  ({ activate: "Kích hoạt", pause: "Tạm dừng", resume: "Tiếp tục", cancel: "Hủy" })[action] ??
  action;
