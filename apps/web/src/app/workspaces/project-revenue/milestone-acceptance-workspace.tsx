"use client";

import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Queue } from "./project-revenue-shared";
import { useMilestoneAcceptanceData } from "./use-project-revenue-client";

export function MilestoneAcceptanceWorkspace() {
  const { rows, dialog, setDialog, createAcceptance } = useMilestoneAcceptanceData();
  return (
    <div className="flex flex-col gap-4">
      <Queue
        title="Milestone acceptance"
        description="Evidence bắt buộc trước recognition."
        rows={rows}
        action={<Button onClick={() => setDialog(true)}>Ghi nhận acceptance</Button>}
        columns={[
          { id: "milestone", header: "Milestone", cell: (r) => r.milestoneId },
          { id: "accepted", header: "Accepted on", cell: (r) => r.acceptedOn ?? "—" },
          {
            id: "amount",
            header: "Amount",
            align: "right",
            cell: (r) => <MoneyCell minor={r.acceptedAmountMinor ?? r.milestoneAmountMinor} />,
          },
          { id: "state", header: "State", cell: (r) => <StatusBadge status={r.state} /> },
        ]}
      />
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <form onSubmit={createAcceptance}>
            <DialogHeader>
              <DialogTitle>Ghi nhận milestone acceptance</DialogTitle>
              <DialogDescription>
                Short form; detail review nằm trên dedicated route.
              </DialogDescription>
            </DialogHeader>
            <FieldGroup className="py-4">
              {[
                ["milestoneId", "Milestone ID"],
                ["reason", "Reason"],
              ].map(([n, l]) => (
                <Field key={n}>
                  <FieldLabel htmlFor={`accept-${n}`}>{l}</FieldLabel>
                  <Input id={`accept-${n}`} name={n} required />
                </Field>
              ))}
            </FieldGroup>
            <DialogFooter>
              <Button type="submit">Tạo draft acceptance</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
