"use client";

import { CalendarClock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMinorVnd } from "@/lib/format/money";

export function SubscriptionSummaryStrip({
  totalCount,
  activeCount,
  scheduledValue,
  pausedCount,
}: Readonly<{
  totalCount: number;
  activeCount: number;
  scheduledValue: bigint;
  pausedCount: number;
}>) {
  return (
    <>
      <Alert>
        <CalendarClock />
        <AlertTitle>Lịch dịch vụ không phải doanh thu kế toán</AlertTitle>
        <AlertDescription>
          Giá trị dưới đây là lịch thương mại dự kiến; không tự xuất hóa đơn, ghi nhận doanh thu,
          công nợ hay thu tiền.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Tổng subscription"
          value={String(totalCount)}
          description="Bao gồm cả lịch sử"
        />
        <MetricCard
          title="Đang sử dụng"
          value={String(activeCount)}
          description="Subscription đang active"
        />
        <MetricCard
          title="Giá trị kỳ dự kiến"
          value={formatMinorVnd(scheduledValue)}
          description="Tổng giá trị của kỳ hiện tại"
        />
        <MetricCard
          title="Đang tạm dừng"
          value={String(pausedCount)}
          description="Có thể tiếp tục khi khách dùng lại"
        />
      </div>
    </>
  );
}

function MetricCard({
  title,
  value: metricValue,
  description,
}: Readonly<{
  title: string;
  value: string;
  description: string;
}>) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{metricValue}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">{description}</CardContent>
    </Card>
  );
}
