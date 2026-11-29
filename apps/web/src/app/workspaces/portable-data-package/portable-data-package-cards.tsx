import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { RowResult, SheetInventory } from "./portable-data-package-types";

export function InventoryCard({
  title,
  inventory,
  summary,
}: {
  title: string;
  inventory: readonly SheetInventory[];
  summary: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{summary}</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tài nguyên</TableHead>
              <TableHead>Sheet</TableHead>
              <TableHead>Rows</TableHead>
              <TableHead>Mutability</TableHead>
              <TableHead>Phạm vi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {inventory.map((item) => (
              <TableRow key={item.resourceType}>
                <TableCell className="font-medium">{item.resourceType}</TableCell>
                <TableCell>{item.sheetName ?? "—"}</TableCell>
                <TableCell>{item.rowCount}</TableCell>
                <TableCell>
                  <Badge variant="outline">{item.mutability}</Badge>
                </TableCell>
                <TableCell>{item.excluded ? item.exclusionReason : "Included"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export function RowResults({ rows }: { rows: readonly RowResult[] }) {
  const visible = rows.filter((row) => row.disposition !== "unchanged" || row.issues.length > 0);
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Sheet / row</TableHead>
            <TableHead>Operation</TableHead>
            <TableHead>Diff status</TableHead>
            <TableHead>Lỗi / cảnh báo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.length ? (
            visible.map((row) => (
              <TableRow key={`${row.sheetName}-${row.rowNumber}`}>
                <TableCell>
                  <div className="font-medium">
                    {row.sheetName} · {row.rowNumber}
                  </div>
                  <div className="text-xs text-muted-foreground">{row.stableId ?? "new row"}</div>
                </TableCell>
                <TableCell>{row.operation}</TableCell>
                <TableCell>
                  <Badge variant={row.disposition === "ready" ? "default" : "destructive"}>
                    {row.disposition}
                  </Badge>
                </TableCell>
                <TableCell>
                  {row.issues.length
                    ? row.issues.map((item) => (
                        <div key={`${item.code}-${item.field ?? ""}`}>
                          <span className="font-medium">{item.code}</span>: {item.message}
                        </div>
                      ))
                    : "Thay đổi hợp lệ"}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-muted-foreground">
                Không có thay đổi hoặc lỗi cần hiển thị.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
