"use client";

import Link from "next/link";
import {
  CandidateConfidence,
  ExplainableFactors,
  rowText,
  type JsonRow,
} from "@/components/banking/reconciliation-components";
import {
  FinancialDataTable,
  type FinancialColumn,
} from "@/components/financial/financial-data-table";
import { MoneyCell } from "@/components/financial/money-cell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Candidate } from "./reconciliation-queries";

export function ReconciliationCandidatesCard({
  candidateRun,
  candidates,
  selectedIds,
  readOnly,
  loading,
  onToggleCandidate,
}: Readonly<{
  candidateRun?: JsonRow;
  candidates: Candidate[];
  selectedIds: readonly string[];
  readOnly: boolean;
  loading: boolean;
  onToggleCandidate: (candidate: Candidate) => void;
}>) {
  const candidateColumns: readonly FinancialColumn<Candidate>[] = [
    {
      id: "target",
      header: "Candidate",
      cell: (candidate) => (
        <div className="flex min-w-52 flex-col gap-1">
          <Link
            className="font-medium underline-offset-4 hover:underline"
            href={
              candidate.targetType === "expense"
                ? `/expenses?resourceId=${encodeURIComponent(candidate.targetId)}`
                : `/documents?resourceId=${encodeURIComponent(candidate.targetId)}`
            }
          >
            {candidate.targetId}
          </Link>
          <span className="text-xs text-muted-foreground">
            {candidate.targetType.replaceAll("_", " ")} · {candidate.status}
          </span>
        </div>
      ),
    },
    {
      id: "confidence",
      header: "Confidence",
      cell: (candidate) => <CandidateConfidence bps={Number(candidate.confidenceBps)} />,
    },
    {
      id: "outstanding",
      header: "Outstanding",
      align: "right",
      cell: (candidate) => <MoneyCell minor={candidate.outstandingMinor} />,
    },
    {
      id: "action",
      header: "Phân bổ",
      cell: (candidate) => (
        <Button
          type="button"
          size="sm"
          variant={selectedIds.includes(candidate.id) ? "secondary" : "outline"}
          onClick={() => onToggleCandidate(candidate)}
          disabled={readOnly}
        >
          {selectedIds.includes(candidate.id) ? "Đã chọn" : "Chọn"}
        </Button>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Candidate và confidence</CardTitle>
        <CardDescription>
          Algorithm {rowText(candidateRun, "algorithmVersion") || "—"}; threshold{" "}
          {rowText(candidateRun, "thresholdBps") || "—"} bps; ambiguity margin{" "}
          {rowText(candidateRun, "ambiguityMarginBps") || "—"} bps.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <FinancialDataTable
          rows={candidates}
          columns={candidateColumns}
          rowKey={(candidate) => candidate.id}
          loading={loading}
          emptyTitle="Chưa có candidate"
          emptyDescription="Chạy gợi ý để tạo candidate run có giải thích."
        />
        {candidates.map((candidate) => (
          <div
            className="flex flex-col gap-2 rounded-md border p-3"
            key={`${candidate.id}-factors`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <strong>{candidate.targetId}</strong>
              <CandidateConfidence bps={Number(candidate.confidenceBps)} />
              <Badge variant="outline">rank {candidate.rank}</Badge>
            </div>
            <ExplainableFactors factors={candidate.factors} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
