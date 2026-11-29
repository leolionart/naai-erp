"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FocusedRecordListWorkspace } from "../focused-record-workspaces";
import { type DirectoryRow, projectStateLabel, rowValue } from "./directory-presentation";

export function CustomerRecordSections({
  customerId,
  customerName,
  customerProjects,
}: Readonly<{
  customerId: string;
  customerName: string;
  customerProjects: readonly DirectoryRow[];
}>) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">1. Danh sách Dự án của Khách hàng</CardTitle>
          <CardDescription className="text-xs">
            Tất cả các dự án dịch vụ đã ký kết với khách hàng {customerName}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {customerProjects.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {customerProjects.map((proj) => {
                const projId = rowValue(proj, "id");
                const rawPName = rowValue(proj, "name");
                let pTitle = rawPName;
                let pNote = rowValue(proj, "notes") || rowValue(proj, "description");
                if (rawPName.includes(" — ")) {
                  const parts = rawPName.split(" — ");
                  pTitle = parts[0]!.trim();
                  if (!pNote) pNote = parts.slice(1).join(" — ").trim();
                }
                return (
                  <Card key={projId} className="flex flex-col justify-between">
                    <CardHeader className="p-4 pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-base font-semibold">{pTitle}</CardTitle>
                          <CardDescription className="font-mono text-xs mt-0.5">
                            {rowValue(proj, "code")}
                          </CardDescription>
                        </div>
                        <Badge variant="outline">
                          {projectStateLabel(rowValue(proj, "state"))}
                        </Badge>
                      </div>
                      {pNote ? (
                        <p className="mt-1 text-xs text-muted-foreground italic line-clamp-2">
                          {pNote}
                        </p>
                      ) : null}
                    </CardHeader>
                    <CardContent className="p-4 pt-0">
                      <Button asChild size="sm" variant="secondary" className="w-full">
                        <Link href={`/projects/${encodeURIComponent(projId)}`}>
                          Xem hồ sơ dự án
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground italic py-2">
              Chưa có dự án nào được gắn trực tiếp cho khách hàng này.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">
                2. Hóa đơn Khách hàng (Đầu ra & Đã liên kết)
              </CardTitle>
              <CardDescription className="text-xs">
                Tất cả các hóa đơn bán ra phát sinh cho khách hàng {customerName}.
              </CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href={`/receivables/customers/${encodeURIComponent(customerId)}`}>
                Xem sổ chi tiết công nợ
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <FocusedRecordListWorkspace kind="documents" initialPartyId={customerId} />
        </CardContent>
      </Card>
    </div>
  );
}
