import { presentExpenseRecord } from "../focused-expense-presentation";
import { presentRevenueRecord } from "../focused-record-presentation";
import {
  nonNullRow,
  sourceKind,
  text,
  type Kind,
  type Row,
  type TaggedRow,
} from "../focused-record-shared";
import { recordCategory } from "@/lib/records/category";

export type FocusedRecordListSortKey = "date" | "id" | "party" | "category" | "amount" | "state";
export type FocusedRecordListSortDirection = "asc" | "desc";
export type FocusedRecordListPayload = { items?: Row[] } | Row[];

/** Activity date used for sorting and period filtering of a list row. */
export function focusedRecordActivityDate(
  row: TaggedRow,
  kind: Kind,
  projects: FocusedRecordListPayload,
  parties: FocusedRecordListPayload,
): string {
  return kind === "documents"
    ? presentRevenueRecord(
        row,
        sourceKind(row) === "recognition" ? "recognition" : "documents",
        Array.isArray(projects) ? projects : (projects.items ?? []),
        Array.isArray(parties) ? parties : (parties.items ?? []),
      ).activityDate
    : presentExpenseRecord(row).activityDate || text(row, "createdAt");
}

/** Applies period, project, party, payee, category and account filters carried by the URL. */
export function filterFocusedRecordListRows(
  input: TaggedRow[],
  {
    kind,
    sourceParams,
    initialProjectId,
    initialPartyId,
    projectsRes,
    partiesRes,
  }: {
    kind: Kind;
    sourceParams: URLSearchParams;
    initialProjectId?: string;
    initialPartyId?: string;
    projectsRes: FocusedRecordListPayload;
    partiesRes: FocusedRecordListPayload;
  },
): TaggedRow[] {
  let rawItems = input;
  const startsOn = sourceParams.get("startsOn");
  const endsOn = sourceParams.get("endsOn");
  // Do not filter out raw records by time when explicitly looking at a specific Project or Customer profile
  if (startsOn || endsOn) {
    rawItems = rawItems.filter((row) => {
      const dateVal = focusedRecordActivityDate(row, kind, projectsRes, partiesRes);
      if (!dateVal) return true;
      if (startsOn && dateVal < startsOn) return false;
      if (endsOn && dateVal > endsOn) return false;
      return true;
    });
  }
  // Commercial documents are already filtered canonically by the API, including
  // project links stored on allocations that are intentionally omitted from list rows.
  if (initialProjectId) {
    rawItems = rawItems.filter(
      (row) =>
        String(row.projectId ?? row.project_id ?? "").trim() === initialProjectId.trim() ||
        (Array.isArray(row.lines) &&
          (row.lines as (Row | null | undefined)[]).filter(nonNullRow).some((l) => {
            const dims = (l.dimensions as Record<string, unknown> | undefined) ?? {};
            return (
              String(
                l.projectId ?? l.project_id ?? dims.projectId ?? dims.project_id ?? "",
              ).trim() === initialProjectId.trim()
            );
          })),
    );
  }
  if (initialPartyId) {
    rawItems = rawItems.filter((row) => {
      if (kind !== "documents")
        return String(row.payeePartyId ?? row.payee_party_id ?? "").trim() === initialPartyId;
      return (
        presentRevenueRecord(
          row,
          sourceKind(row) === "recognition" ? "recognition" : "documents",
          Array.isArray(projectsRes) ? projectsRes : (projectsRes.items ?? []),
          Array.isArray(partiesRes) ? partiesRes : (partiesRes.items ?? []),
        ).customerId === initialPartyId.trim()
      );
    });
  }
  const payeePartyId = sourceParams.get("payeePartyId");
  if (kind === "expenses" && payeePartyId) {
    rawItems = rawItems.filter((row) => {
      const resolvedPayee = text(row, sourceKind(row) === "expenses" ? "payeePartyId" : "partyId");
      return payeePartyId === "unclassified" ? !resolvedPayee : resolvedPayee === payeePartyId;
    });
  }
  const categoryId = sourceParams.get("categoryId");
  if (categoryId) {
    rawItems = rawItems.filter((row) => {
      if (Array.isArray(row.lines)) {
        const lineCategories = (row.lines as (Row | null | undefined)[])
          .filter(nonNullRow)
          .map((l) => {
            const dims = (l.dimensions as Record<string, unknown> | undefined) ?? {};
            return String(
              l.expenseCategoryCode ?? l.expense_category_code ?? dims.category ?? "",
            ).trim();
          });
        return categoryId === "unclassified"
          ? lineCategories.every((value) => !value)
          : lineCategories.some((value) => value === categoryId.trim());
      }
      const rowCategory = String(row.category ?? "").trim();
      return categoryId === "unclassified" ? !rowCategory : rowCategory === categoryId.trim();
    });
  }
  const accountCode = sourceParams.get("accountCode")?.trim();
  if (kind === "expenses" && accountCode) {
    rawItems = rawItems.filter((row) => {
      const resolvedAccount = text(
        row,
        "counterAccountCode",
        "counter_account_code",
        "controlAccountCode",
        "control_account_code",
      );
      return resolvedAccount === accountCode;
    });
  }
  return rawItems;
}

/** Sorts list rows by the selected column; dates use parsed time with undated rows last. */
export function sortFocusedRecordListRows(
  filteredRows: readonly Row[],
  {
    kind,
    sortKey,
    sortDirection,
    projects,
    parties,
  }: {
    kind: Kind;
    sortKey: FocusedRecordListSortKey;
    sortDirection: FocusedRecordListSortDirection;
    projects: Row[];
    parties: Row[];
  },
): Row[] {
  const valueFor = (row: Row, key: FocusedRecordListSortKey): string => {
    if (key === "date") {
      return kind === "documents"
        ? presentRevenueRecord(
            row,
            sourceKind(row) === "recognition" ? "recognition" : "documents",
            projects,
            parties,
          ).activityDate
        : presentExpenseRecord(row).activityDate;
    }
    if (key === "id") return text(row, "documentNumber", "id");
    if (key === "party")
      return text(
        row,
        kind === "documents" ? "customerName" : "payeeName",
        kind === "documents" ? "partyId" : "payeePartyId",
      );
    if (key === "category") return recordCategory(row);
    if (key === "amount") return text(row, "grossMinor", "amountMinor", "amount");
    return text(row, "state");
  };
  return [...filteredRows].sort((left, right) => {
    const a = valueFor(left, sortKey);
    const b = valueFor(right, sortKey);
    let comparison: number;
    if (sortKey === "date") {
      const leftTime = a ? Date.parse(a) : Number.NaN;
      const rightTime = b ? Date.parse(b) : Number.NaN;
      if (Number.isNaN(leftTime) || Number.isNaN(rightTime)) {
        return Number.isNaN(leftTime) === Number.isNaN(rightTime)
          ? 0
          : Number.isNaN(leftTime)
            ? 1
            : -1;
      } else comparison = leftTime - rightTime;
    } else {
      comparison = a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
    }
    return sortDirection === "asc" ? comparison : -comparison;
  });
}
