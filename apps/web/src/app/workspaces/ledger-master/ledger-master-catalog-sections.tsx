"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type ApiRow, field } from "./ledger-master-queries";
import { SimpleTable } from "./ledger-master-simple-table";

export function AccountSection({
  accounts,
  selected,
  busy,
  onSelect,
  onDeactivate,
}: {
  accounts: ApiRow[];
  selected?: ApiRow;
  busy: boolean;
  onSelect: (row: ApiRow) => void;
  onDeactivate: () => void;
}) {
  return (
    <div>
      <SimpleTable
        columns={["code", "name", "root_type", "is_active"]}
        rows={accounts}
        selected={selected}
        onSelect={onSelect}
      />
      {selected ? (
        <Button
          type="button"
          variant="destructive"
          disabled={busy || field(selected, "is_active", "isActive") === false}
          onClick={onDeactivate}
        >
          Ngừng sử dụng
        </Button>
      ) : null}
    </div>
  );
}

export function ResourceSection({
  resources,
  resourceName,
  onResourceName,
  rows,
  onLoad,
  busy,
}: {
  resources: ApiRow[];
  resourceName: string;
  onResourceName: (name: string) => void;
  rows: ApiRow[];
  onLoad: () => void;
  busy: boolean;
}) {
  const known = resources.length
    ? resources.map((item) => String(item.name))
    : ["parties", "projects", "contracts", "milestones", "dimensions", "tax-code-versions"];
  return (
    <div>
      <div className="flex items-center gap-2">
        <Select value={resourceName} onValueChange={onResourceName}>
          <SelectTrigger aria-label="Danh mục" className="min-w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {known.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button type="button" disabled={busy} onClick={onLoad}>
          Tải danh mục
        </Button>
      </div>
      <SimpleTable
        columns={["id", "code", "name", "display_name", "state", "status"]}
        rows={rows}
      />
    </div>
  );
}
