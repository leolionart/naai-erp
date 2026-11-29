"use client";

import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Detail, LifecycleActions } from "./project-revenue-shared";
import { useResourceDetailData } from "./use-project-revenue-client";

export function ResourceDetailWorkspace({
  kind,
  id,
}: Readonly<{ kind: "budget" | "scope" | "recognition"; id: string }>) {
  const { resource, path, load } = useResourceDetailData(kind, id);
  if (!resource)
    return (
      <Card>
        <CardContent>Đang tải…</CardContent>
      </Card>
    );
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{resource.title ?? resource.name ?? resource.id}</CardTitle>
          <CardDescription>
            <StatusBadge status={resource.state} />
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {kind === "recognition" ? (
            <>
              <Detail label="Khách hàng" value={String(resource.customerName ?? "—")} />
              <Detail
                label="Dự án"
                value={String(resource.projectName ?? resource.projectId ?? "—")}
              />
              <Detail label="Ngày ghi nhận" value={String(resource.effectiveOn ?? "—")} />
              <Detail
                label="Số tiền ghi nhận"
                value={<MoneyCell minor={String(resource.amountMinor ?? "0")} />}
              />
              <Detail label="Diễn giải" value={String(resource.reason ?? "—")} />
            </>
          ) : (
            Object.entries(resource)
              .filter(([k]) => ["projectId", "currency", "costDeltaMinor", "journalId"].includes(k))
              .map(([k, v]) => (
                <div key={k}>
                  <span className="text-xs text-muted-foreground">{k}</span>
                  <div>{String(v)}</div>
                </div>
              ))
          )}
        </CardContent>
      </Card>
      <LifecycleActions resource={resource} path={path} reload={load} />
    </div>
  );
}
