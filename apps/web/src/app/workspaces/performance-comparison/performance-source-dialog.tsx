"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { unavailableReason, type SourceSelection } from "./performance-comparison-helpers";

function SourceList({ title, ids }: Readonly<{ title: string; ids: readonly string[] }>) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {ids.length ? (
        <div className="flex flex-wrap gap-2">
          {ids.map((id) => (
            <Badge key={id} variant="outline" className="max-w-full break-all">
              {id}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Không có source ID.</p>
      )}
    </section>
  );
}

export function SourceDialog({
  selection,
  onOpenChange,
}: Readonly<{ selection?: SourceSelection; onOpenChange: (open: boolean) => void }>) {
  return (
    <Dialog
      open={Boolean(selection)}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <DialogContent className="flex max-h-[min(90vh,48rem)] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nguồn · {selection?.label}</DialogTitle>
          <DialogDescription>
            Source IDs và formula metadata từ cùng read model của báo cáo.
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-1">
          {selection ? (
            <>
              <div className="rounded-lg border p-3 text-sm">
                <p className="font-medium">Công thức</p>
                <p className="mt-1 text-muted-foreground">{selection.line.basis}</p>
                <p className="text-muted-foreground">{selection.line.formulaVersion}</p>
              </div>
              <SourceList
                title="Nguồn actual / numerator"
                ids={selection.line.numeratorSourceIds}
              />
              <SourceList
                title="Nguồn comparison / denominator"
                ids={selection.line.denominatorSourceIds}
              />
              {selection.line.status !== "available" ? (
                <Alert>
                  <AlertTitle>Kết quả N/A</AlertTitle>
                  <AlertDescription>{unavailableReason(selection.line)}</AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : null}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Đóng</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
