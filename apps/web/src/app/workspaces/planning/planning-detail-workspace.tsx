"use client";

import Link from "next/link";
import { MoneyCell } from "@/components/financial/money-cell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PlanningActionDialogs } from "./planning-action-dialogs";
import type { PlanningKind } from "./planning-helpers";
import { Fact } from "./planning-shared";
import { usePlanningDetailData } from "./use-planning-data";

export function PlanningDetailWorkspace({
  kind,
  id,
}: Readonly<{ kind: PlanningKind; id: string }>) {
  const { resource, error, action, setAction, reason, setReason, runAction } =
    usePlanningDetailData(kind, id);

  if (error)
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  if (!resource) return <div className="text-sm text-muted-foreground">Đang tải version…</div>;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{resource.id}</CardTitle>
          <CardDescription>
            Version {resource.versionNumber} · {resource.startsOn} → {resource.endsOn}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Fact label="State" value={resource.state} />
          <Fact label="Actual basis" value={resource.actualBasis} />
          <Fact label="Currency" value={resource.currency} />
          {"amountMinor" in resource ? (
            <Fact label="Target amount" value={<MoneyCell minor={resource.amountMinor} />} />
          ) : (
            <>
              <Fact label="Scenario" value={resource.scenario} />
              <Fact label="Snapshot" value={`${resource.snapshotKind} · ${resource.asOfDate}`} />
            </>
          )}
          <Fact
            label="Dimensions"
            value={
              [
                resource.dimensions.teamId,
                resource.dimensions.serviceLineCode,
                resource.dimensions.ownerId,
              ]
                .filter(Boolean)
                .join(" · ") || "Toàn công ty"
            }
          />
        </CardContent>
      </Card>
      <div className="flex flex-wrap gap-2">
        {kind === "forecasts" ? (
          <Button asChild variant="outline">
            <Link href={`/forecast/scenarios/${encodeURIComponent(id)}/composition`}>
              Xem cấu phần dự báo
            </Link>
          </Button>
        ) : null}
        {resource.nextActions.includes("publish") && (
          <Button onClick={() => setAction("publish")}>Publish version</Button>
        )}
        {resource.nextActions.includes("supersede") && (
          <Button variant="destructive" onClick={() => setAction("supersede")}>
            Supersede version
          </Button>
        )}
      </div>
      <PlanningActionDialogs
        action={action}
        onClearAction={() => setAction(undefined)}
        reason={reason}
        onReasonChange={setReason}
        onConfirm={runAction}
      />
    </div>
  );
}
