"use client";

import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DeleteForecastComponentAlertDialog,
  ForecastSourceDrilldownDialog,
  ForecastTransitionAlertDialog,
} from "./forecast-composition-action-dialogs";
import {
  ForecastCompositionComponentsCard,
  ForecastCompositionSummaryMetrics,
} from "./forecast-composition-components-card";
import { ForecastCompositionFilterPopover } from "./forecast-composition-filter-popover";
import {
  CreateForecastComponentDialog,
  EditForecastComponentDialog,
} from "./forecast-composition-form-dialogs";
import { useForecastCompositionDetailData } from "./use-forecast-composition-data";

export function ForecastCompositionDetailWorkspace({
  forecastId,
}: Readonly<{ forecastId: string }>) {
  const {
    composition,
    rows,
    error,
    loading,
    searchParams,
    createOpen,
    setCreateOpen,
    filtersOpen,
    setFiltersOpen,
    selected,
    setSelected,
    editing,
    setEditing,
    deleting,
    setDeleting,
    transition,
    setTransition,
    reason,
    setReason,
    deleteReason,
    setDeleteReason,
    create,
    runTransition,
    update,
    remove,
    applyFilters,
    clearFilters,
  } = useForecastCompositionDetailData(forecastId);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <Button asChild variant="outline">
          <Link href={`/forecast/scenarios/${encodeURIComponent(forecastId)}`}>
            Forecast detail
          </Link>
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setFiltersOpen(true)}>
            Bộ lọc
          </Button>
          <Button onClick={() => setCreateOpen(true)}>Thêm cấu phần</Button>
        </div>
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Không thể tải forecast</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <ForecastCompositionSummaryMetrics composition={composition} loading={loading} />
      {composition?.confidenceFlags.length ? (
        <Alert>
          <AlertTitle>Confidence flags</AlertTitle>
          <AlertDescription>
            {composition.confidenceFlags.map((flag) => flag.code).join(" · ")}
          </AlertDescription>
        </Alert>
      ) : null}
      <ForecastCompositionComponentsCard
        composition={composition}
        rows={rows}
        loading={loading}
        onSelect={setSelected}
        onEdit={setEditing}
        onTransition={setTransition}
        onDelete={setDeleting}
      />

      <CreateForecastComponentDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={(event) => void create(event)}
      />

      <EditForecastComponentDialog
        editing={editing}
        onClose={() => setEditing(undefined)}
        onSubmit={(event) => void update(event)}
      />

      <ForecastCompositionFilterPopover
        open={filtersOpen}
        searchParams={searchParams}
        onOpenChange={setFiltersOpen}
        onApply={applyFilters}
        onClear={clearFilters}
      />

      <ForecastSourceDrilldownDialog selected={selected} onClose={() => setSelected(undefined)} />

      <ForecastTransitionAlertDialog
        transition={transition}
        reason={reason}
        onReasonChange={setReason}
        onClose={() => setTransition(undefined)}
        onConfirm={() => void runTransition()}
      />

      <DeleteForecastComponentAlertDialog
        deleting={deleting}
        deleteReason={deleteReason}
        onDeleteReasonChange={setDeleteReason}
        onClose={() => {
          setDeleting(undefined);
          setDeleteReason("");
        }}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
