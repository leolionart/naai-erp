"use client";

import Link from "next/link";
import { ArrowLeftIcon, LinkIcon, RefreshCwIcon, SearchIcon, UnlinkIcon } from "lucide-react";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { TransferCandidateContract } from "@naai-erp/contracts";
import { formatIsoDate } from "@/lib/format";
import { FeeCard, JournalAndDrilldown, Meta, TransactionCard } from "./internal-transfer-cards";
import { useInternalTransfer } from "./use-internal-transfer";

export function InternalTransferWorkspace({ transferId }: Readonly<{ transferId: string }>) {
  const {
    transfer,
    candidates,
    selected,
    setSelected,
    candidateSheet,
    setCandidateSheet,
    pairDialog,
    setPairDialog,
    unmatchDialog,
    setUnmatchDialog,
    unmatchReason,
    setUnmatchReason,
    busy,
    error,
    notice,
    load,
    pair,
    unmatch,
    attempt,
    source,
    destination,
    fee,
    state,
    locked,
  } = useInternalTransfer(transferId);

  const candidateColumns: readonly FinancialColumn<TransferCandidateContract>[] = [
    {
      id: "candidate",
      header: "Giao dịch đối ứng",
      cell: (candidate) => (
        <div className="flex min-w-48 flex-col gap-1">
          <strong>{candidate.transactionId}</strong>
          <span className="text-xs text-muted-foreground">
            {candidate.financialAccountId} · {formatIsoDate(candidate.bookingDate)}
          </span>
        </div>
      ),
    },
    {
      id: "amount",
      header: "Số tiền",
      align: "right",
      cell: (candidate) => <MoneyCell minor={candidate.amountMinor} />,
    },
    {
      id: "score",
      header: "Confidence",
      cell: (candidate) => (
        <Badge variant="outline">{(candidate.confidenceBps / 100).toFixed(2)}%</Badge>
      ),
    },
    {
      id: "action",
      header: "Thao tác",
      cell: (candidate) => (
        <Button
          size="sm"
          variant="outline"
          disabled={!candidate.eligible || locked}
          onClick={() => {
            setSelected(candidate);
            setPairDialog(true);
          }}
        >
          Ghép cặp
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="ghost" asChild>
          <Link href="/banking/internal-transfers">
            <ArrowLeftIcon data-icon="inline-start" />
            Về danh sách chuyển tiền nội bộ
          </Link>
        </Button>
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Không thể xử lý transfer</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle>Transfer {transferId}</CardTitle>
            <CardDescription>
              Principal nội bộ không tác động P&amp;L; fee là dòng riêng.
            </CardDescription>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
            <Button variant="outline" onClick={load} disabled={busy}>
              {busy ? <Spinner /> : <RefreshCwIcon data-icon="inline-start" />}Tải chi tiết
            </Button>
            {!locked ? (
              <Button
                variant="outline"
                onClick={() => setCandidateSheet(true)}
                disabled={!transfer}
              >
                <SearchIcon data-icon="inline-start" />
                Tìm đối ứng
              </Button>
            ) : null}
            {locked ? (
              <Button variant="destructive" onClick={() => setUnmatchDialog(true)}>
                <UnlinkIcon data-icon="inline-start" />
                Hủy ghép
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Meta label="Trạng thái" node={state ? <StatusBadge status={state} /> : "—"} />
          <Meta
            label="Principal"
            node={
              transfer ? (
                <MoneyCell minor={transfer.principalAmountMinor} className="text-left" />
              ) : (
                "—"
              )
            }
          />
          <Meta
            label="Fee riêng"
            node={fee ? <MoneyCell minor={fee.amountMinor} className="text-left" /> : "—"}
          />
          <Meta
            label="Transit outstanding"
            node={
              transfer ? (
                <MoneyCell minor={transfer.transitOutstandingMinor} className="text-left" />
              ) : (
                "—"
              )
            }
          />
        </CardContent>
      </Card>

      {state === "pending_counterpart" ? (
        <Alert>
          <AlertTitle>Chờ đối ứng qua transit</AlertTitle>
          <AlertDescription>
            Transfer mới có một leg. Principal đang nằm ở transit account{" "}
            {attempt?.transitAccountId ?? "do API chỉ định"} cho tới khi ghép chiều còn lại.
          </AlertDescription>
        </Alert>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2" aria-label="Hai chiều chuyển nội bộ">
        <TransactionCard title="Chiều tiền ra" leg={source} missing="Chưa có giao dịch chiều ra" />
        <TransactionCard
          title="Chiều tiền vào"
          leg={destination}
          missing="Chờ giao dịch chiều vào"
        />
      </section>
      <FeeCard fee={fee} />
      <JournalAndDrilldown attempt={attempt} />

      <Dialog open={candidateSheet} onOpenChange={setCandidateSheet}>
        <DialogContent className="flex max-h-[min(90vh,48rem)] w-[min(96vw,42rem)] flex-col sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Candidate giao dịch đối ứng</DialogTitle>
            <DialogDescription>
              Chỉ ghép giao dịch tài khoản sở hữu khác, chiều ngược dấu và đủ điều kiện API.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 overflow-y-auto pr-1">
            <FinancialDataTable
              rows={candidates}
              columns={candidateColumns}
              rowKey={(candidate) => candidate.transactionId}
              emptyTitle="Chưa có candidate"
              emptyDescription="Chưa import chiều đối ứng hoặc candidate đang cần review."
            />
            {candidates.map((candidate) => (
              <div
                className="mt-3 flex flex-col gap-2 rounded-md border p-3"
                key={`${candidate.transactionId}-factors`}
              >
                <div className="flex flex-wrap gap-2">
                  <strong>{candidate.transactionId}</strong>
                  {candidate.reasons.map((reason) => (
                    <Badge variant="outline" key={reason}>
                      {reason}
                    </Badge>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(candidate.factors).map(([name, value]) => (
                    <Badge variant="secondary" key={name}>
                      {name}: {String(value)}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={pairDialog} onOpenChange={setPairDialog}>
        <DialogContent>
          <form onSubmit={pair}>
            <DialogHeader>
              <DialogTitle>Ghép cặp transfer</DialogTitle>
              <DialogDescription>
                {source?.transactionId || destination?.transactionId || "Leg hiện có"} ↔{" "}
                {selected?.transactionId}. Principal và fee không được chỉnh trong bước ghép.
              </DialogDescription>
            </DialogHeader>
            <FieldGroup className="py-4">
              <Field>
                <FieldLabel htmlFor="pair-reason">Lý do ghép</FieldLabel>
                <Input id="pair-reason" name="reason" required />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPairDialog(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={busy}>
                <LinkIcon data-icon="inline-start" />
                Xác nhận ghép
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={unmatchDialog} onOpenChange={setUnmatchDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy ghép transfer?</AlertDialogTitle>
            <AlertDialogDescription>
              API sẽ kiểm soát reversal/transit restoration. Raw bank transactions không bị sửa hoặc
              xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field>
            <FieldLabel htmlFor="unmatch-reason">Lý do audit</FieldLabel>
            <Input
              id="unmatch-reason"
              value={unmatchReason}
              onChange={(event) => setUnmatchReason(event.target.value)}
              required
            />
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel>Giữ nguyên</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={!unmatchReason.trim() || busy}
              onClick={unmatch}
            >
              Xác nhận hủy ghép
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
