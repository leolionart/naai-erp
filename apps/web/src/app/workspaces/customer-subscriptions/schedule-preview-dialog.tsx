"use client";

import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuthenticatedApiClient } from "@/lib/api";
import { formatMinorVnd } from "@/lib/format/money";
import {
  type Subscription,
  type SubscriptionRow,
  dateLabel,
  rowValue,
} from "./subscription-presentation";

export function SchedulePreviewDialog({
  subscription,
  onOpenChange,
}: Readonly<{
  subscription?: Subscription;
  onOpenChange(open: boolean): void;
}>) {
  const { client } = useAuthenticatedApiClient();
  const [through, setThrough] = useState("");
  const [periods, setPeriods] = useState<readonly SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (subscription) {
      const date = new Date();
      date.setFullYear(date.getFullYear() + 1);
      setThrough(date.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }));
      setPeriods([]);
      setError("");
    }
  }, [subscription]);
  async function preview() {
    if (!subscription || !through) return;
    setLoading(true);
    setError("");
    try {
      const result = await client.data<{
        accountingNeutral: true;
        periods: readonly SubscriptionRow[];
      }>(
        `customer-service-subscriptions/${encodeURIComponent(subscription.id)}/schedule-preview?through=${encodeURIComponent(through)}`,
      );
      setPeriods(result.periods ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tạo lịch dự kiến.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Dialog open={Boolean(subscription)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Lịch dịch vụ dự kiến</DialogTitle>
          <DialogDescription>
            Lịch thương mại để theo dõi; không phải hóa đơn, doanh thu, công nợ hoặc dòng tiền.
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="schedule-through">Tạo lịch đến ngày</FieldLabel>
            <div className="flex gap-2">
              <Input
                id="schedule-through"
                type="date"
                value={through}
                onChange={(event) => setThrough(event.target.value)}
              />
              <Button type="button" onClick={() => void preview()} disabled={loading}>
                {loading ? "Đang tạo…" : "Xem lịch"}
              </Button>
            </div>
          </Field>
        </FieldGroup>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {periods.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kỳ</TableHead>
                  <TableHead>Thời gian dịch vụ</TableHead>
                  <TableHead>Ngày tính phí</TableHead>
                  <TableHead className="text-right">Giá trị dự kiến</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map((period) => (
                  <TableRow key={rowValue(period, "sequence")}>
                    <TableCell>{rowValue(period, "sequence")}</TableCell>
                    <TableCell>
                      {dateLabel(rowValue(period, "serviceStartsOn"))} –{" "}
                      {dateLabel(rowValue(period, "serviceEndsOn"))}
                    </TableCell>
                    <TableCell>{dateLabel(rowValue(period, "billingOn"))}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMinorVnd(rowValue(period, "scheduledValueMinor"))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Chưa tạo lịch</EmptyTitle>
              <EmptyDescription>Chọn ngày giới hạn rồi bấm Xem lịch.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
