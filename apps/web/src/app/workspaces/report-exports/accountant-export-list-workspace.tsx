"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AccountantExportContract } from "@naai-erp/contracts";
import { Download, FilePlus2, Filter } from "lucide-react";
import { ModulePage } from "@/components/layout/module-page";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverActiveAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverFooter,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuthenticatedApiClient } from "@/lib/api";
import { AccountantExportCreateDialog } from "./accountant-export-create-dialog";
import {
  type DirectWorkbookKind,
  type DirectWorkbookOption,
  type ExportFormat,
  currentYear,
  demoExport,
  directWorkbookOptions,
  filterAccountantExportsByFormat,
  reportLabels,
  resolveDirectWorkbookFilename,
} from "./report-export-catalog";
import { PreviewAlert, Readiness } from "./snapshot-readiness-dialog";

export function AccountantExportListWorkspace() {
  const { client, connection, token, hydrated, hasToken } = useAuthenticatedApiClient();
  const [exports, setExports] = useState<readonly AccountantExportContract[]>([demoExport]);
  const [fallback, setFallback] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [format, setFormat] = useState<"all" | ExportFormat>("all");
  const [startsOn, setStartsOn] = useState(`${currentYear}-01-01`);
  const [endsOn, setEndsOn] = useState(`${currentYear}-12-31`);
  const [downloading, setDownloading] = useState<DirectWorkbookKind>();
  const [downloadError, setDownloadError] = useState("");

  useEffect(() => {
    if (!hydrated || !hasToken) return;
    void client
      .data<{ items: AccountantExportContract[] }>("accountant-exports")
      .then((result) => {
        setExports(result.items);
        setFallback(false);
      })
      .catch(() => undefined);
  }, [client, hasToken, hydrated]);

  const visible = filterAccountantExportsByFormat(exports, format);

  async function downloadDirectWorkbook(option: DirectWorkbookOption) {
    setDownloading(option.kind);
    setDownloadError("");
    try {
      if (!startsOn || !endsOn || startsOn > endsOn)
        throw new Error("Khoảng thời gian xuất dữ liệu không hợp lệ.");
      const query = new URLSearchParams({ startsOn, endsOn });
      const response = await fetch(
        `${connection.baseUrl}/api/v1/organizations/${encodeURIComponent(connection.organizationId)}/${option.path}?${query}`,
        {
          headers: {
            accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            ...(token ? { authorization: `Bearer ${token}` } : {}),
            "x-correlation-id": crypto.randomUUID(),
          },
        },
      );
      if (!response.ok) {
        const payload = (await response.json().catch(() => undefined)) as
          { error?: { message?: string } } | undefined;
        throw new Error(
          payload?.error?.message ?? `Không thể tải workbook (HTTP ${response.status}).`,
        );
      }
      const objectUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = resolveDirectWorkbookFilename(
        option,
        startsOn,
        endsOn,
        response.headers.get("content-disposition"),
      );
      anchor.click();
      URL.revokeObjectURL(objectUrl);
    } catch (cause) {
      setDownloadError(cause instanceof Error ? cause.message : "Không thể tải workbook.");
    } finally {
      setDownloading(undefined);
    }
  }

  return (
    <ModulePage
      title="Xuất dữ liệu kế toán"
      description="Tạo, kiểm tra và tải các gói CSV/XLSX bám vào snapshot bất biến."
      section="Tài chính"
    >
      <div className="flex flex-col gap-6">
        <PreviewAlert fallback={fallback} />
        <Card>
          <CardHeader>
            <CardTitle>Tải nhanh dữ liệu theo kỳ</CardTitle>
            <CardDescription>
              Chọn khoảng thời gian một lần rồi tải đúng workbook cần gửi kế toán hoặc dùng để kiểm
              kê nội bộ.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="direct-export-starts-on">Từ ngày</FieldLabel>
                <Input
                  id="direct-export-starts-on"
                  type="date"
                  value={startsOn}
                  onChange={(event) => setStartsOn(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="direct-export-ends-on">Đến ngày</FieldLabel>
                <Input
                  id="direct-export-ends-on"
                  type="date"
                  value={endsOn}
                  onChange={(event) => setEndsOn(event.target.value)}
                />
              </Field>
            </FieldGroup>
            <div className="grid gap-4 lg:grid-cols-3">
              {directWorkbookOptions.map((option) => (
                <Card key={option.kind} className="h-full shadow-none">
                  <CardHeader>
                    <CardTitle className="text-base">{option.title}</CardTitle>
                    <CardDescription>{option.description}</CardDescription>
                  </CardHeader>
                  <CardFooter className="mt-auto">
                    <Button
                      className="w-full"
                      variant={option.kind === "management" ? "default" : "outline"}
                      disabled={!hasToken || downloading != null}
                      onClick={() => void downloadDirectWorkbook(option)}
                    >
                      <Download data-icon="inline-start" />
                      {downloading === option.kind ? "Đang tải…" : `Tải ${option.title}`}
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Form-78 là lớp dữ liệu hóa đơn điện tử gốc; các sheet Bảng kê là dữ liệu đã chuẩn hóa
              để đối chiếu. Workbook quản trị không tự tạo dữ liệu lương hoặc thưởng khi hệ thống
              chưa có resource chuẩn.
            </p>
            {downloadError ? (
              <Alert variant="destructive">
                <AlertTitle>Không thể tải workbook</AlertTitle>
                <AlertDescription>{downloadError}</AlertDescription>
              </Alert>
            ) : null}
          </CardContent>
        </Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">{visible.length} gói xuất</p>
            <h2 className="text-xl font-semibold">Lịch sử bàn giao</h2>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setFilterOpen(true)}>
              <Filter data-icon="inline-start" />
              Bộ lọc
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <FilePlus2 data-icon="inline-start" />
              Tạo gói xuất
            </Button>
          </div>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Gói xuất gần đây</CardTitle>
            <CardDescription>
              Mỗi file giữ nguyên snapshot, hash và trạng thái readiness lúc tạo.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Báo cáo</TableHead>
                  <TableHead>Định dạng</TableHead>
                  <TableHead>Snapshot</TableHead>
                  <TableHead>Readiness</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((item) => (
                  <TableRow key={`${item.id}-${item.version}`}>
                    <TableCell>
                      <div className="font-medium">{reportLabels[item.snapshot.reportKind]}</div>
                      <div className="text-xs text-muted-foreground">
                        {item.snapshot.period.asOfDate}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{item.format.toUpperCase()}</Badge>
                    </TableCell>
                    <TableCell>
                      <Link
                        className="underline underline-offset-4"
                        href={`/reports/report-snapshots/${item.snapshotId}?version=${item.snapshotVersion}`}
                      >
                        {item.snapshotId} · v{item.snapshotVersion}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Readiness value={item.snapshot.readiness} />
                    </TableCell>
                    <TableCell>
                      {item.state === "generated" ? "Đang hiệu lực" : "Đã thay thế"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" asChild>
                        <Link
                          href={`/reports/accountant-exports/${item.id}?version=${item.version}`}
                        >
                          Mở chi tiết
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
      <Popover open={filterOpen} onOpenChange={setFilterOpen}>
        <PopoverActiveAnchor open={Boolean(filterOpen)} />
        <PopoverContent
          align="end"
          sideOffset={8}
          className="max-h-[min(80vh,40rem)] w-[min(92vw,30rem)] overflow-y-auto"
        >
          <PopoverHeader>
            <PopoverTitle>Lọc gói xuất</PopoverTitle>
            <PopoverDescription>Thu hẹp danh sách theo định dạng bàn giao.</PopoverDescription>
          </PopoverHeader>
          <div className="px-4">
            <FieldGroup>
              <Field>
                <FieldLabel>Định dạng</FieldLabel>
                <Select
                  value={format}
                  onValueChange={(value) => setFormat(value as "all" | ExportFormat)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="all">Tất cả</SelectItem>
                      <SelectItem value="csv">CSV</SelectItem>
                      <SelectItem value="xlsx">XLSX</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
          </div>
          <PopoverFooter>
            <Button onClick={() => setFilterOpen(false)}>Áp dụng</Button>
          </PopoverFooter>
        </PopoverContent>
      </Popover>
      <AccountantExportCreateDialog open={createOpen} onOpenChange={setCreateOpen} />
    </ModulePage>
  );
}
