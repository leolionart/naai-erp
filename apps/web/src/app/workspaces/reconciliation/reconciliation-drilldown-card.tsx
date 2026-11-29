"use client";

import Link from "next/link";
import { rowText, type JsonRow } from "@/components/banking/reconciliation-components";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ReconciliationDrillDown({
  detail,
  attempt,
}: Readonly<{ detail?: JsonRow; attempt?: JsonRow }>) {
  const allocations = Array.isArray(attempt?.allocations) ? (attempt.allocations as JsonRow[]) : [];
  const drilldown = (detail?.drilldown as JsonRow | undefined) ?? {};
  const journalId = rowText(drilldown, "journalId");
  const evidenceIds = Array.isArray(drilldown.evidenceIds) ? drilldown.evidenceIds.map(String) : [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Drill-down reconciliation</CardTitle>
        <CardDescription>
          Reconciliation {rowText(detail, "id") || "—"} → allocation/payment → journal →
          source/evidence.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {journalId ? (
          <Button variant="outline" asChild>
            <Link href={`/accounting/journals?journalId=${encodeURIComponent(journalId)}`}>
              Mở journal {journalId}
            </Link>
          </Button>
        ) : null}
        {allocations.map((allocation) => {
          const kind = rowText(allocation, "targetType");
          const id = rowText(allocation, "targetId");
          return (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
              key={`${rowText(allocation, "lineNumber")}-${id}`}
            >
              <div>
                <strong>{id}</strong>
                <p className="text-xs text-muted-foreground">
                  Allocation {rowText(allocation, "id") || "—"} · target amount{" "}
                  {rowText(allocation, "targetAmountMinor")}
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={
                    kind === "expense"
                      ? `/expenses?resourceId=${encodeURIComponent(id)}`
                      : `/documents?resourceId=${encodeURIComponent(id)}`
                  }
                >
                  Mở source
                </Link>
              </Button>
            </div>
          );
        })}
        {evidenceIds.map((id) => (
          <Button key={id} variant="outline" size="sm" asChild>
            <Link href={`/evidence?resourceId=${encodeURIComponent(id)}`}>Evidence {id}</Link>
          </Button>
        ))}
        {!journalId && !allocations.length && !evidenceIds.length ? (
          <p className="text-sm text-muted-foreground">Chưa có readback drill-down.</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
