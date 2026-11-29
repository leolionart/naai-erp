"use client";

import { Button } from "@/components/ui/button";
import { type ApiRow, field } from "./ledger-master-queries";
import { SimpleTable } from "./ledger-master-simple-table";

export function JournalSection({
  journals,
  selected,
  busy,
  onSelect,
  onAction,
}: {
  journals: ApiRow[];
  selected?: ApiRow;
  busy: boolean;
  onSelect: (row: ApiRow) => void;
  onAction: (action: "approve" | "post" | "reverse") => void;
}) {
  return (
    <div>
      <SimpleTable
        columns={["id", "journalDate", "description", "state"]}
        rows={journals}
        selected={selected}
        onSelect={onSelect}
      />
      {selected ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy || field(selected, "state") !== "draft"}
            onClick={() => onAction("approve")}
          >
            Duyệt
          </Button>
          <Button
            type="button"
            disabled={busy || field(selected, "state") !== "approved"}
            onClick={() => onAction("post")}
          >
            Post sổ
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy || field(selected, "state") !== "posted"}
            onClick={() => onAction("reverse")}
          >
            Đảo bút toán
          </Button>
        </div>
      ) : null}
    </div>
  );
}
