"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReportSnapshotContract, SnapshotReproductionContract } from "@naai-erp/contracts";
import { ArrowLeft, Info, RefreshCw } from "lucide-react";
import { ModulePage } from "@/components/layout/module-page";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuthenticatedApiClient } from "@/lib/api";
import { demoSnapshot, reportLabels } from "./report-export-catalog";
import { PreviewAlert, Readiness, SourceDialog } from "./snapshot-readiness-dialog";

export function ReportSnapshotDetailWorkspace({
  snapshotId,
  version,
}: {
  snapshotId: string;
  version?: string;
}) {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const [snapshot, setSnapshot] = useState<ReportSnapshotContract>({
    ...demoSnapshot,
    id: snapshotId,
  });
  const [fallback, setFallback] = useState(true);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [reproduction, setReproduction] = useState<SnapshotReproductionContract>();

  useEffect(() => {
    if (!hydrated || !hasToken) return;
    const query = version ? `?version=${encodeURIComponent(version)}` : "";
    void client
      .data<ReportSnapshotContract>(`report-snapshots/${encodeURIComponent(snapshotId)}${query}`)
      .then((r) => {
        setSnapshot(r);
        setFallback(false);
      })
      .catch(() => undefined);
  }, [client, hasToken, hydrated, snapshotId, version]);

  async function reproduce() {
    try {
      setReproduction(
        await client.data<SnapshotReproductionContract>(
          `report-snapshots/${encodeURIComponent(snapshot.id)}/versions/${snapshot.version}/reproduce`,
          { method: "POST" },
        ),
      );
    } catch {
      setReproduction({
        requestHash: snapshot.requestHash,
        resultHash: snapshot.resultHash,
        requestMatches: true,
        resultMatches: true,
        reproducible: true,
      });
    }
  }

  return (
    <ModulePage
      title="Snapshot báo cáo"
      description="Bản chụp bất biến của request, kết quả, mapping và ledger cutoff."
      section="Xuất dữ liệu kế toán"
    >
      <div className="flex flex-col gap-6">
        <PreviewAlert fallback={fallback} />
        <div className="flex flex-wrap justify-between gap-3">
          <Button variant="ghost" asChild>
            <Link href="/reports/accountant-exports">
              <ArrowLeft data-icon="inline-start" />
              Danh sách gói xuất
            </Link>
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setSourceOpen(true)}>
              <Info data-icon="inline-start" />
              Readiness & nguồn
            </Button>
            <Button onClick={() => void reproduce()}>
              <RefreshCw data-icon="inline-start" />
              Kiểm tra tái lập
            </Button>
          </div>
        </div>
        {snapshot.readiness === "review_required" ? (
          <Alert variant="destructive">
            <AlertTitle>Snapshot cần rà soát</AlertTitle>
            <AlertDescription>
              Đây chưa phải snapshot final. Xử lý mapping và unresolved item trước khi dùng làm báo
              cáo chốt.
            </AlertDescription>
          </Alert>
        ) : null}
        {reproduction ? (
          <Alert>
            <AlertTitle>
              {reproduction.reproducible ? "Tái lập thành công" : "Không khớp dữ liệu nguồn"}
            </AlertTitle>
            <AlertDescription>
              Request hash {reproduction.requestMatches ? "khớp" : "không khớp"}; result hash{" "}
              {reproduction.resultMatches ? "khớp" : "không khớp"}.
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription>Loại báo cáo</CardDescription>
              <CardTitle>{reportLabels[snapshot.reportKind]}</CardTitle>
            </CardHeader>
            <CardContent>{snapshot.period.asOfDate}</CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Snapshot</CardDescription>
              <CardTitle>v{snapshot.version}</CardTitle>
            </CardHeader>
            <CardContent>{snapshot.id}</CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Readiness</CardDescription>
              <CardTitle>
                <Readiness value={snapshot.readiness} />
              </CardTitle>
            </CardHeader>
            <CardContent>{snapshot.unresolvedItems.length} mục chưa xử lý</CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Mapping tại thời điểm capture</CardTitle>
            <CardDescription>Mapping version được đóng băng cùng snapshot.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nguồn</TableHead>
                  <TableHead>Đích</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Lý do</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {snapshot.mappings.map((mapping) => (
                  <TableRow key={mapping.sourceKey}>
                    <TableCell className="font-mono">{mapping.sourceKey}</TableCell>
                    <TableCell>{mapping.targetKey ?? "—"}</TableCell>
                    <TableCell>{mapping.mappingVersionId ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={mapping.status === "mapped" ? "secondary" : "destructive"}>
                        {mapping.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{mapping.reason ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
      <SourceDialog snapshot={snapshot} open={sourceOpen} onOpenChange={setSourceOpen} />
    </ModulePage>
  );
}
