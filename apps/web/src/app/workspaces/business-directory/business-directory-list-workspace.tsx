"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Columns3, LayoutGrid } from "lucide-react";
import { PeriodRangeNavigator } from "@/components/layout/period-range-navigator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  projectMatchesDirectoryFilters,
  resolveProjectDirectoryPeriod,
} from "../business-directory-filters";
import { DirectoryCardGrid } from "./directory-card-grid";
import { DirectoryEditor } from "./directory-editor-dialog";
import { type DirectoryKind, directoryCardValue, rowValue } from "./directory-presentation";
import { ProjectFilterPopover } from "./project-filter-popover";
import { ProjectKanban } from "./project-kanban-board";
import { useBusinessDirectoryData } from "./use-business-directory-data";

export function BusinessDirectoryWorkspace({ kind }: Readonly<{ kind: DirectoryKind }>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const {
    client,
    rows,
    relatedRows,
    projectFinancials,
    loading,
    error,
    updatingProjectId,
    load,
    updateProjectState,
  } = useBusinessDirectoryData(kind, searchParams);

  const projectState = searchParams.get("state") ?? "all";
  const viewMode = searchParams.get("view") === "kanban" ? "kanban" : "grid";
  const period = resolveProjectDirectoryPeriod(searchParams);
  const startsOn = kind === "projects" ? period.startsOn : "";
  const endsOn = kind === "projects" ? period.endsOn : "";
  const filtered = rows.filter((row) => {
    if (kind === "projects") {
      return projectMatchesDirectoryFilters(row, {
        query,
        state: projectState,
        startsOn,
        endsOn,
      });
    }
    const matchesQuery = Object.values(row).some((item) =>
      String(item ?? "")
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
    return matchesQuery;
  });
  const kanbanRows = rows.filter((row) =>
    projectMatchesDirectoryFilters(row, { query, state: "all", startsOn, endsOn }),
  );
  const partyNames = new Map(
    (kind === "projects" ? relatedRows : rows).map((row) => [
      rowValue(row, "id"),
      directoryCardValue(row.display_name ?? row.legal_name),
    ]),
  );
  const projectCounts = new Map<string, number>();
  const projectFinancialsById = new Map(
    projectFinancials.map((row) => [rowValue(row, "projectId"), row]),
  );
  if (kind === "customers") {
    for (const project of relatedRows) {
      const clientId = rowValue(project, "client_party_id");
      if (clientId) projectCounts.set(clientId, (projectCounts.get(clientId) ?? 0) + 1);
    }
  }

  function changeView(nextView: string) {
    if (nextView !== "grid" && nextView !== "kanban") return;
    const next = new URLSearchParams(searchParams.toString());
    if (nextView === "kanban") next.set("view", "kanban");
    else next.delete("view");
    router.replace(`${pathname}${next.size ? `?${next.toString()}` : ""}`);
  }

  function applyProjectFilters(data: FormData) {
    const next = new URLSearchParams(searchParams.toString());
    for (const name of ["state", "startsOn", "endsOn"]) {
      const selected = String(data.get(name) ?? "").trim();
      if (!selected || selected === "all") {
        next.delete(name);
      } else {
        next.set(name, selected);
      }
    }
    router.replace(`${pathname}${next.size ? `?${next.toString()}` : ""}`);
    setFilterOpen(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="secondary" className="text-xs font-normal">
            {kind === "projects" && viewMode === "kanban" ? kanbanRows.length : filtered.length} bản
            ghi
          </Badge>
          <PeriodRangeNavigator />
          <Input
            className="w-48 sm:w-64"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={kind === "customers" ? "Tìm khách hàng…" : "Tìm dự án…"}
            aria-label={kind === "customers" ? "Tìm khách hàng" : "Tìm dự án"}
          />
        </div>
        <div className="flex max-w-full flex-wrap justify-end gap-2">
          {kind === "projects" ? (
            <ToggleGroup
              type="single"
              value={viewMode}
              onValueChange={changeView}
              variant="outline"
              size="sm"
              spacing={0}
              aria-label="Chế độ hiển thị dự án"
            >
              <ToggleGroupItem value="grid" aria-label="Dạng thẻ">
                <LayoutGrid data-icon="inline-start" />
                Thẻ
              </ToggleGroupItem>
              <ToggleGroupItem value="kanban" aria-label="Kanban">
                <Columns3 data-icon="inline-start" />
                Kanban
              </ToggleGroupItem>
            </ToggleGroup>
          ) : null}
          {kind === "projects" ? (
            <ProjectFilterPopover
              open={filterOpen}
              onOpenChange={setFilterOpen}
              params={searchParams}
              onApply={applyProjectFilters}
            />
          ) : null}
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            Làm mới
          </Button>
          <Button onClick={() => setEditor(true)}>Tạo mới</Button>
        </div>
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Không tải được dữ liệu</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {kind === "projects" && viewMode === "kanban" ? (
        <ProjectKanban
          rows={kanbanRows}
          updatingProjectId={updatingProjectId}
          onStateChange={updateProjectState}
        />
      ) : (
        <DirectoryCardGrid
          kind={kind}
          rows={filtered}
          partyNames={partyNames}
          projectCounts={projectCounts}
          projectFinancialsById={projectFinancialsById}
        />
      )}
      {!loading &&
      (kind === "projects" && viewMode === "kanban" ? kanbanRows : filtered).length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có dữ liệu phù hợp.</p>
      ) : null}
      <DirectoryEditor
        kind={kind}
        open={editor}
        onOpenChange={setEditor}
        client={client}
        onSaved={load}
      />
    </div>
  );
}
