"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  planningApi,
  useAuthenticatedApiClient,
  type ForecastComponent,
  type ForecastComponentTransition,
  type ForecastComponentUpdate,
  type ForecastComposition,
  type ForecastVersion,
} from "@/lib/api";
import {
  type ForecastComponentTransitionDraft,
  buildForecastFilterQuery,
  filterForecastComponents,
} from "./forecast-composition-queries";

export function useForecastCompositionQueueData() {
  const { client, hydrated } = useAuthenticatedApiClient();
  const [rows, setRows] = useState<ForecastVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!hydrated) return;
    setError(undefined);
    client
      .data<{ items: readonly ForecastVersion[] }>(planningApi.forecasts)
      .then((result) => setRows([...result.items]))
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Không thể tải forecast"))
      .finally(() => setLoading(false));
  }, [client, hydrated]);

  return { rows, loading, error };
}

export function useForecastCompositionDetailData(forecastId: string) {
  const { client, hydrated } = useAuthenticatedApiClient();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [composition, setComposition] = useState<ForecastComposition>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<ForecastComponent>();
  const [editing, setEditing] = useState<ForecastComponent>();
  const [deleting, setDeleting] = useState<ForecastComponent>();
  const [transition, setTransition] = useState<ForecastComponentTransitionDraft>();
  const [reason, setReason] = useState("");
  const [deleteReason, setDeleteReason] = useState("");

  const load = useCallback(async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(undefined);
    try {
      setComposition(await client.data<ForecastComposition>(planningApi.composition(forecastId)));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải cấu phần dự báo");
    } finally {
      setLoading(false);
    }
  }, [client, forecastId, hydrated]);

  useEffect(() => void load(), [load]);

  const rows = useMemo(
    () =>
      filterForecastComponents(composition?.components ?? [], {
        section: searchParams.get("section"),
        kind: searchParams.get("kind"),
        reviewState: searchParams.get("reviewState"),
      }),
    [composition, searchParams],
  );

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await client.data(planningApi.components(forecastId), {
      method: "POST",
      body: {
        schemaVersion: 1,
        section: form.get("section"),
        kind: form.get("kind"),
        direction: form.get("direction"),
        scheduledOn: form.get("scheduledOn"),
        amountMinor: form.get("amountMinor"),
        probabilityBps: Number(form.get("probabilityBps")),
        currency: composition?.currency ?? "VND",
        source: {
          type: form.get("sourceType"),
          id: form.get("sourceId"),
          commercialRootType: String(form.get("commercialRootType") || "") || undefined,
          commercialRootId: String(form.get("commercialRootId") || "") || undefined,
        },
        sourceSnapshot: {},
        note: String(form.get("note") || "") || undefined,
        reason: form.get("reason"),
      },
    });
    setCreateOpen(false);
    await load();
  }

  async function runTransition() {
    if (!transition) return;
    await client.data(
      planningApi.componentAction(forecastId, transition.component.id, transition.action),
      {
        method: "POST",
        body: {
          schemaVersion: 1,
          expectedResourceVersion: transition.component.resourceVersion,
          reason,
        },
      },
    );
    setTransition(undefined);
    setReason("");
    await load();
  }

  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    const body: ForecastComponentUpdate = {
      schemaVersion: 1,
      expectedResourceVersion: editing.resourceVersion,
      scheduledOn: String(form.get("scheduledOn")),
      amountMinor: String(form.get("amountMinor")),
      probabilityBps: Number(form.get("probabilityBps")),
      note: String(form.get("note") || "") || undefined,
      reason: String(form.get("reason")),
    };
    await client.data(planningApi.component(forecastId, editing.id), {
      method: "PATCH",
      body,
    });
    setEditing(undefined);
    await load();
  }

  async function remove() {
    if (!deleting) return;
    const body: ForecastComponentTransition = {
      schemaVersion: 1,
      expectedResourceVersion: deleting.resourceVersion,
      reason: deleteReason,
    };
    await client.data(planningApi.component(forecastId, deleting.id), {
      method: "DELETE",
      body,
    });
    setDeleting(undefined);
    setDeleteReason("");
    await load();
  }

  function applyFilters(form: FormData) {
    const query = buildForecastFilterQuery(form);
    router.replace(query.size ? `${pathname}?${query}` : pathname);
    setFiltersOpen(false);
  }

  function clearFilters() {
    router.replace(pathname);
  }

  return {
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
  };
}
