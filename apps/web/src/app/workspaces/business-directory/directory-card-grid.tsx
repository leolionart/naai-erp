"use client";

import Link from "next/link";
import { CalendarDays, Mail, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type DirectoryKind,
  type DirectoryRow,
  directoryCardValue,
  formatDirectoryMoney,
  projectPeriodLabel,
  projectStateLabel,
  rowValue,
} from "./directory-presentation";

export function DirectoryCardGrid({
  kind,
  rows,
  partyNames,
  projectCounts,
  projectFinancialsById,
}: Readonly<{
  kind: DirectoryKind;
  rows: readonly DirectoryRow[];
  partyNames: ReadonlyMap<string, string>;
  projectCounts: ReadonlyMap<string, number>;
  projectFinancialsById: ReadonlyMap<string, DirectoryRow>;
}>) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {rows.map((row) => {
        const id = rowValue(row, "id");
        const customer = kind === "customers";
        const rawName = customer ? rowValue(row, "display_name") : rowValue(row, "name");
        let title = rawName;
        let note = rowValue(row, "notes") || rowValue(row, "description");
        if (!customer && rawName.includes(" — ")) {
          const parts = rawName.split(" — ");
          title = parts[0]!.trim();
          if (!note) note = parts.slice(1).join(" — ").trim();
        }
        const financial = customer ? undefined : projectFinancialsById.get(id);
        const contractedMinor = BigInt(rowValue(financial ?? {}, "contractedMinor") || "0");
        const recognizedMinor = BigInt(rowValue(financial ?? {}, "recognizedMinor") || "0");
        const invoicedMinor = BigInt(rowValue(financial ?? {}, "invoicedMinor") || "0");
        const progress = (part: bigint) =>
          contractedMinor > 0n
            ? Math.min(100, Number((part * 10_000n) / contractedMinor) / 100)
            : 0;

        return (
          <Card key={id} data-testid={`${kind}-card-${id}`} className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="space-y-1">
                <CardTitle className="text-base font-semibold leading-tight">{title}</CardTitle>
                <CardDescription className="font-mono text-xs">
                  {customer
                    ? directoryCardValue(rowValue(row, "normalized_tax_id"), "Chưa có MST")
                    : directoryCardValue(rowValue(row, "code"), id)}
                </CardDescription>
              </div>
              {note ? (
                <p className="mt-2 text-xs text-muted-foreground line-clamp-2 italic">{note}</p>
              ) : null}
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4 pt-0">
              {customer ? (
                <div className="grid gap-2 text-sm">
                  <p className="font-medium">{projectCounts.get(id) ?? 0} dự án đã liên kết</p>
                  <p className="flex min-w-0 items-center gap-2 text-muted-foreground">
                    <Mail className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{directoryCardValue(rowValue(row, "email"))}</span>
                  </p>
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="size-4 shrink-0" aria-hidden="true" />
                    {directoryCardValue(rowValue(row, "phone"))}
                  </p>
                </div>
              ) : (
                <div className="grid gap-2 text-sm">
                  <p className="font-medium">
                    {partyNames.get(rowValue(row, "client_party_id")) ?? "Chưa gán khách hàng"}
                  </p>
                  <p className="text-muted-foreground">
                    {directoryCardValue(
                      rowValue(row, "default_service_line_code"),
                      "Chưa phân loại dịch vụ",
                    )}
                    {rowValue(row, "contract_type") ? ` · ${rowValue(row, "contract_type")}` : ""}
                  </p>
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                    {projectPeriodLabel(row)}
                  </p>
                  <p className="font-medium">
                    Ngân sách{" "}
                    {formatDirectoryMoney(
                      rowValue(row, "budget_minor"),
                      rowValue(row, "currency") || "VND",
                    )}
                  </p>
                  {financial ? (
                    <div className="space-y-2 border-t pt-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Tiến độ theo cam kết hợp đồng
                      </p>
                      {[
                        ["Doanh thu đã ghi nhận", recognizedMinor, progress(recognizedMinor)],
                        ["Đã xuất hóa đơn", invoicedMinor, progress(invoicedMinor)],
                      ].map(([label, amount, percent]) => (
                        <div key={String(label)} className="space-y-1">
                          <div className="flex items-center justify-between gap-3 text-xs">
                            <span>{String(label)}</span>
                            <span className="tabular-nums">
                              {Number(percent).toLocaleString("vi-VN", {
                                maximumFractionDigits: 1,
                              })}
                              %
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {formatDirectoryMoney(
                              String(amount),
                              rowValue(row, "currency") || "VND",
                            )}{" "}
                            /{" "}
                            {formatDirectoryMoney(
                              String(contractedMinor),
                              rowValue(row, "currency") || "VND",
                            )}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
              <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3">
                <Badge variant="outline" className="shrink-0">
                  {customer ? rowValue(row, "status") : projectStateLabel(rowValue(row, "state"))}
                </Badge>
                <div className="flex flex-wrap justify-end gap-2">
                  {customer ? (
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/receivables/customers/${encodeURIComponent(id)}`}>Công nợ</Link>
                    </Button>
                  ) : null}
                  <Button asChild size="sm">
                    <Link href={`/${kind}/${encodeURIComponent(id)}`}>Mở hồ sơ</Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
