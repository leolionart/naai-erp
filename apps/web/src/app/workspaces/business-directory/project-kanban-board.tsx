"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { type DirectoryRow, PROJECT_STATES, rowValue } from "./directory-presentation";

export function ProjectKanban({
  rows,
  updatingProjectId,
  onStateChange,
}: Readonly<{
  rows: readonly DirectoryRow[];
  updatingProjectId: string;
  onStateChange(project: DirectoryRow, state: string): void | Promise<void>;
}>) {
  const [draggedProjectId, setDraggedProjectId] = useState("");
  const projectsById = new Map(rows.map((row) => [rowValue(row, "id"), row]));

  return (
    <ScrollArea className="w-full pb-3">
      <div className="grid min-w-[78rem] grid-cols-5 gap-3 pb-3">
        {PROJECT_STATES.map((state) => {
          const projects = rows.filter((row) => rowValue(row, "state") === state.value);
          return (
            <section
              key={state.value}
              data-testid={`project-kanban-column-${state.value}`}
              className="flex min-h-[32rem] flex-col gap-3 rounded-xl border bg-muted/20 p-3"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const id = event.dataTransfer.getData("text/project-id") || draggedProjectId;
                const project = projectsById.get(id);
                if (project) void onStateChange(project, state.value);
                setDraggedProjectId("");
              }}
            >
              <header className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{state.label}</h2>
                <Badge variant="secondary">{projects.length}</Badge>
              </header>
              <div className="flex flex-col gap-3">
                {projects.map((project) => {
                  const id = rowValue(project, "id");
                  const rawName = rowValue(project, "name");
                  const [title, ...nameNote] = rawName.split(" — ");
                  const note =
                    rowValue(project, "notes") ||
                    rowValue(project, "description") ||
                    nameNote.join(" — ");
                  return (
                    <Card
                      key={id}
                      data-testid={`project-kanban-card-${id}`}
                      draggable={!updatingProjectId}
                      aria-busy={updatingProjectId === id}
                      className="cursor-grab active:cursor-grabbing"
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/project-id", id);
                        setDraggedProjectId(id);
                      }}
                      onDragEnd={() => setDraggedProjectId("")}
                    >
                      <CardHeader className="gap-1 pb-3">
                        <CardTitle className="text-sm leading-snug">{title}</CardTitle>
                        <CardDescription className="font-mono text-xs">
                          {rowValue(project, "code") || id}
                        </CardDescription>
                        {note ? (
                          <p className="line-clamp-2 text-xs text-muted-foreground">{note}</p>
                        ) : null}
                      </CardHeader>
                      <CardContent className="pt-0">
                        <Button asChild size="sm" variant="outline" className="w-full">
                          <Link href={`/projects/${encodeURIComponent(id)}`}>Mở hồ sơ</Link>
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
