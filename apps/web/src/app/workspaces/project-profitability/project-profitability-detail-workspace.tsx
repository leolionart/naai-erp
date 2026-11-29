"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleAlertIcon } from "lucide-react";
import { FinancialDataTable } from "@/components/financial/financial-data-table";
import { KpiCard } from "@/components/financial/kpi-card";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  projectProfitabilityApi,
  type ProjectProfitabilityDetail,
  useAuthenticatedApiClient,
} from "@/lib/api";
import { percentage, queryFrom } from "./project-profitability-format";
import { BreakdownTable } from "./project-profitability-shared";

export function ProjectProfitabilityDetailWorkspace({
  projectId,
}: Readonly<{ projectId: string }>) {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const searchParams = useSearchParams();
  const [detail, setDetail] = useState<ProjectProfitabilityDetail>();
  const [error, setError] = useState<string>();
  const query = useMemo(
    () => queryFrom(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );
  const load = useCallback(async () => {
    if (!hydrated) return;
    setError(undefined);
    if (!hasToken) {
      setDetail(undefined);
      setError("AUTH_REQUIRED");
      return;
    }
    try {
      setDetail(
        await client.data<ProjectProfitabilityDetail>(
          `${projectProfitabilityApi.project(projectId)}?${query}`,
        ),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải profitability drill-down");
    }
  }, [client, hasToken, hydrated, projectId, query]);
  useEffect(() => void load(), [load]);
  if (error)
    return (
      <Alert variant="destructive">
        <AlertTitle>Không thể tải dự án</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  if (!detail)
    return <div className="text-sm text-muted-foreground">Đang tải profitability drill-down…</div>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">
            {detail.projectCode} · {detail.projectName}
          </h2>
          <p className="text-sm text-muted-foreground">
            {detail.periodStart} → {detail.periodEnd} · as of {detail.asOf}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href={`/reports/project-profitability?${query}`}>Quay lại báo cáo</Link>
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <KpiCard
          title="Lợi nhuận gộp"
          period="Doanh thu − chi phí trực tiếp"
          value={<MoneyCell minor={detail.grossMarginMinor} />}
          comparison={percentage(detail.grossMarginBps)}
        />
      </div>
      {detail.confidenceDetails.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {detail.confidenceDetails.map((flag) => {
            const titleMap: Record<string, string> = {
              missing_dimensions: "Chưa gán nhãn Dự án / Khách hàng (Missing Dimensions)",
              unbilled_work: "Khối lượng đã làm chưa xuất hóa đơn (Unbilled Work)",
              overdue_ar: "Có công nợ quá hạn chưa thu (Overdue Receivable)",
              budget_overrun: "Vượt ngân sách dự kiến (Budget Overrun)",
            };
            const descMap: Record<string, string> = {
              missing_dimensions:
                "Phát hiện một số chứng từ phát sinh chưa gán mã dự án. Hệ thống đã tự động liên kết nguồn dữ liệu để không làm gián đoạn báo cáo.",
              unbilled_work:
                "Đã nghiệm thu khối lượng công việc nhưng chưa phát hành hóa đơn GTGT cho khách hàng.",
              overdue_ar:
                "Có hóa đơn GTGT đã xuất nhưng đã quá hạn thanh toán theo điều khoản hợp đồng.",
              budget_overrun: "Chi phí thực tế phát sinh đã vượt quá hạn mức ngân sách phê duyệt.",
            };
            return (
              <Alert
                variant={flag.severity === "critical" ? "destructive" : "default"}
                key={flag.code}
              >
                <CircleAlertIcon />
                <AlertTitle>{titleMap[flag.code] ?? flag.title}</AlertTitle>
                <AlertDescription>{descMap[flag.code] ?? flag.description}</AlertDescription>
              </Alert>
            );
          })}
        </div>
      ) : (
        <Alert>
          <AlertTitle>Dữ liệu chuẩn hóa 100%</AlertTitle>
          <AlertDescription>Tất cả chứng từ đã được đối soát và phân loại đầy đủ.</AlertDescription>
        </Alert>
      )}
      <BreakdownTable
        title="Doanh thu ghi nhận"
        description="Milestone và recognition sources; invoiced/collected chỉ là axes đối chiếu."
        rows={detail.revenueBreakdown.map((row, index) => ({
          id: `revenue-${row.kind}-${index}`,
          label:
            row.kind === "recognized"
              ? "Doanh thu ghi nhận"
              : row.kind === "invoiced"
                ? "Đã xuất hóa đơn"
                : "Đã thu tiền",
          kind: row.kind,
          amountMinor: row.amountMinor,
          sourceId: row.sourceIds.join(", "),
        }))}
      />
      <BreakdownTable
        title="Chi phí trực tiếp của dự án"
        description="Chi phí thực tế từ khoản chi đã gắn trực tiếp với dự án."
        rows={detail.directCostBreakdown.map((row, index) => ({
          id: `direct-${row.kind}-${index}`,
          label: "Chi phí thực tế",
          kind: row.kind,
          amountMinor: row.amountMinor,
          sourceId: row.sourceIds.join(", "),
        }))}
      />
      <Card>
        <CardHeader>
          <CardTitle>Đối chiếu kiểm soát</CardTitle>
          <CardDescription>
            Báo cáo dự án phải khớp với sổ cái và các chiều dữ liệu báo cáo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FinancialDataTable
            rows={[
              {
                id: "direct",
                label: "Chi phí trực tiếp của dự án",
                ...detail.glTie,
              },
            ]}
            columns={[
              { id: "control", header: "Khoản kiểm soát", cell: (row) => row.label },
              {
                id: "source",
                header: "Báo cáo",
                align: "right",
                cell: (row) => <MoneyCell minor={row.sourceMinor} />,
              },
              {
                id: "ledger",
                header: "Sổ cái",
                align: "right",
                cell: (row) => <MoneyCell minor={row.ledgerMinor} />,
              },
              {
                id: "difference",
                header: "Chênh lệch",
                align: "right",
                cell: (row) => <MoneyCell minor={row.differenceMinor} />,
              },
              {
                id: "status",
                header: "Trạng thái",
                cell: (row) => (
                  <StatusBadge status={row.status === "tied_out" ? "reconciled" : "needs_review"} />
                ),
              },
            ]}
            rowKey={(row) => row.id}
          />
        </CardContent>
      </Card>
    </div>
  );
}
