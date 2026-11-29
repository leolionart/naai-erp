"use client";

import Link from "next/link";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Button } from "@/components/ui/button";
import { Queue } from "./project-revenue-shared";
import { useRevenueRecognitionData } from "./use-project-revenue-client";

export function RevenueRecognitionQueueWorkspace() {
  const { events, acceptances } = useRevenueRecognitionData();
  return (
    <div className="flex flex-col gap-4">
      <Button variant="outline" asChild>
        <Link href="/milestone-acceptances">Milestone acceptances</Link>
      </Button>
      <Queue
        title="Ghi nhận doanh thu"
        description="Doanh thu ghi nhận theo dự án, chính sách và bằng chứng đã được duyệt."
        rows={events}
        columns={[
          {
            id: "event",
            header: "Khách hàng / Dự án",
            cell: (r) => (
              <Link className="font-medium underline" href={`/revenue-recognition/${r.id}`}>
                <span className="block">{r.customerName || "Chưa xác định khách hàng"}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {r.projectName || r.projectId}
                </span>
              </Link>
            ),
          },
          {
            id: "recognized",
            header: "Số tiền ghi nhận",
            align: "right",
            cell: (r) => <MoneyCell minor={r.amountMinor} />,
          },
          { id: "date", header: "Ngày ghi nhận", cell: (r) => r.effectiveOn },
          { id: "state", header: "Trạng thái", cell: (r) => <StatusBadge status={r.state} /> },
        ]}
      />
      <Queue
        title="Recent milestone acceptance"
        description="Acceptance is evidence, not recognition by itself."
        rows={acceptances}
        columns={[
          { id: "milestone", header: "Mốc nghiệm thu", cell: (r) => r.milestoneId },
          {
            id: "amount",
            header: "Giá trị",
            align: "right",
            cell: (r) => <MoneyCell minor={r.acceptedAmountMinor ?? r.milestoneAmountMinor} />,
          },
          { id: "state", header: "Trạng thái", cell: (r) => <StatusBadge status={r.state} /> },
        ]}
      />
    </div>
  );
}
