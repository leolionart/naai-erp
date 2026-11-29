"use client";

import { DraftReasonsBadge } from "../draft-reasons-banner";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getFundingSourceLabel } from "@/components/forms/document-expense-forms";
import { presentExpenseRecord } from "../focused-expense-presentation";
import { presentRevenueRecord } from "../focused-record-presentation";
import { recordPartyId, relationshipIdList } from "../focused-record-relationships";
import { recordCategory } from "@/lib/records/category";
import { human, money, sourceKind, text, type Kind, type Row } from "../focused-record-shared";
import {
  FocusedRecordLoadMoreFooter,
  FocusedRecordSortHead,
  type FocusedRecordSortKey,
} from "../focused-record-toolbar";

export function FocusedRecordListBody({
  kind,
  loading,
  sortedRows,
  visibleLimit,
  onLoadMore,
  projects,
  parties,
  current,
  resolveCategoryName,
  sortKey,
  sortDirection,
  onToggleSort,
  onOpenQuickView,
}: {
  kind: Kind;
  loading: boolean;
  sortedRows: readonly Row[];
  visibleLimit: number;
  onLoadMore: () => void;
  projects: Row[];
  parties: Row[];
  current: { singular: string };
  resolveCategoryName: (code?: string) => string;
  sortKey: FocusedRecordSortKey;
  sortDirection: "asc" | "desc";
  onToggleSort: (next: FocusedRecordSortKey) => void;
  onOpenQuickView: (row: Row) => void;
}) {
  const SortHead = ({
    label,
    value,
    className,
  }: {
    label: string;
    value: FocusedRecordSortKey;
    className?: string;
  }) => (
    <FocusedRecordSortHead
      label={label}
      value={value}
      sortKey={sortKey}
      sortDirection={sortDirection}
      onToggle={onToggleSort}
      className={className}
    />
  );

  if (loading) return <Skeleton className="h-64 w-full" />;
  if (!sortedRows.length)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Chưa có {current.singular}</EmptyTitle>
          <EmptyDescription>Tạo bản ghi mới hoặc thay đổi bộ lọc.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <SortHead className="w-[140px]" label="Mã bản ghi" value="id" />
            <SortHead className="w-[110px]" label="Ngày chứng từ" value="date" />
            <TableHead className="w-[180px]">Nguồn thanh toán / Trục</TableHead>
            <SortHead className="w-[160px]" label="Danh mục nghiệp vụ" value="category" />
            <SortHead label={kind === "documents" ? "Khách hàng" : "Chi cho ai"} value="party" />
            {kind === "documents" ? <TableHead>Dự án</TableHead> : null}
            <TableHead>Nội dung / Diễn giải</TableHead>
            <SortHead className="w-[140px] text-right" label="Tổng tiền" value="amount" />
            <SortHead className="w-[120px]" label="Trạng thái" value="state" />
            <TableHead className="w-[110px] text-right">Thao tác</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedRows.slice(0, visibleLimit).map((row) => {
            const id = text(row, "id");
            const rowSource = sourceKind(row);
            const revenuePresentation =
              kind === "documents"
                ? presentRevenueRecord(
                    row,
                    rowSource === "recognition" ? "recognition" : "documents",
                    projects,
                    parties,
                  )
                : undefined;
            const expensePresentation = kind === "expenses" ? presentExpenseRecord(row) : undefined;
            const dateVal =
              revenuePresentation?.activityDate ??
              expensePresentation?.activityDate ??
              text(row, "expenseDate", "effectiveOn");
            const rawParty =
              revenuePresentation?.customerId ??
              expensePresentation?.payeePartyId ??
              recordPartyId(row, projects);
            const partyMatch = parties.find((p) => String(p.id) === rawParty);
            const partyName = partyMatch
              ? text(partyMatch, "displayName") || text(partyMatch, "name") || rawParty
              : rawParty || "—";
            const docNumber = text(row, "documentNumber") || id;
            const catCode = expensePresentation?.category || recordCategory(row);
            const catName = resolveCategoryName(catCode);
            const projectIds =
              revenuePresentation?.projectIds ?? relationshipIdList(row, "projectId");
            const projectNames =
              revenuePresentation?.projectNames ??
              projectIds.map((projectId) => {
                const project = projects.find((candidate) => text(candidate, "id") === projectId);
                return project ? text(project, "name", "code") || projectId : projectId;
              });
            const relationshipTitle = [
              projectNames.length ? `Dự án: ${projectNames.join(", ")}` : "",
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <TableRow key={id}>
                <TableCell className="font-semibold text-foreground">{docNumber}</TableCell>
                <TableCell className="font-medium text-foreground tabular-nums">
                  {dateVal || "—"}
                </TableCell>
                <TableCell>
                  {rowSource === "recognition" ? (
                    <Badge variant="outline">Doanh thu ghi nhận · Không hóa đơn</Badge>
                  ) : kind === "expenses" || text(row, "type") === "purchase_invoice" ? (
                    <span className="text-sm">
                      {getFundingSourceLabel(
                        expensePresentation?.counterAccountCode ||
                          text(row, "counterAccountCode", "controlAccountCode"),
                      )}
                    </span>
                  ) : (
                    <Badge variant="outline">{human(text(row, "type"))} · Có hóa đơn</Badge>
                  )}
                </TableCell>
                <TableCell>
                  {catName ? <Badge variant="secondary">{catName}</Badge> : "—"}
                </TableCell>
                <TableCell className="max-w-[220px] truncate font-medium" title={partyName}>
                  {partyName}
                </TableCell>
                {kind === "documents" ? (
                  <TableCell className="max-w-[260px]" title={relationshipTitle || undefined}>
                    {projectNames.length ? (
                      <div className="text-sm">
                        <span className="truncate font-medium">{projectNames.join(", ")}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Chưa phân bổ</span>
                    )}
                  </TableCell>
                ) : null}
                <TableCell
                  className="max-w-[200px] truncate text-muted-foreground"
                  title={expensePresentation?.description || text(row, "businessPurpose", "reason")}
                >
                  {expensePresentation?.description ||
                    text(row, "businessPurpose", "reason") ||
                    "—"}
                </TableCell>
                <TableCell className="text-right tabular-nums font-semibold text-foreground">
                  {money(
                    revenuePresentation?.amountMinor ??
                      expensePresentation?.amountMinor ??
                      text(row, "grossMinor", "amountMinor"),
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">{human(text(row, "state"))}</Badge>
                  <DraftReasonsBadge record={row} />
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="outline" size="sm" onClick={() => void onOpenQuickView(row)}>
                    <Eye data-icon="inline-start" />
                    Xem
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <FocusedRecordLoadMoreFooter
        totalCount={sortedRows.length}
        visibleLimit={visibleLimit}
        onLoadMore={onLoadMore}
      />
    </>
  );
}
