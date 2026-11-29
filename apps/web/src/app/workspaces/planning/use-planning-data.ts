"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { planningApi, useAuthenticatedApiClient } from "@/lib/api";
import {
  buildPlanningCreateBody,
  buildPlanningQuery,
  queryPath,
  type PlanningAction,
  type PlanningKind,
  type PlanningRow,
} from "./planning-helpers";

export function usePlanningQueueData(kind: PlanningKind) {
  const { client, hydrated } = useAuthenticatedApiClient();
  const searchParams = useSearchParams();
  const [rows, setRows] = useState<PlanningRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [createOpen, setCreateOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const load = useCallback(async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(undefined);
    const query = buildPlanningQuery(kind, searchParams);
    try {
      const result = await client.data<{ items: readonly PlanningRow[] }>(queryPath(kind, query));
      setRows([...result.items]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải kế hoạch");
    } finally {
      setLoading(false);
    }
  }, [client, hydrated, kind, searchParams]);

  useEffect(() => void load(), [load]);

  const create = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      await client.data(kind === "targets" ? planningApi.targets : planningApi.forecasts, {
        method: "POST",
        body: buildPlanningCreateBody(kind, form),
      });
      setCreateOpen(false);
      await load();
    },
    [client, kind, load],
  );

  return {
    rows,
    loading,
    error,
    createOpen,
    setCreateOpen,
    filtersOpen,
    setFiltersOpen,
    searchParams,
    create,
  };
}

export function usePlanningDetailData(kind: PlanningKind, id: string) {
  const { client, hydrated } = useAuthenticatedApiClient();
  const [resource, setResource] = useState<PlanningRow>();
  const [error, setError] = useState<string>();
  const [action, setAction] = useState<PlanningAction>();
  const [reason, setReason] = useState("");
  const path = kind === "targets" ? planningApi.target(id) : planningApi.forecast(id);

  const load = useCallback(async () => {
    if (!hydrated) return;
    setError(undefined);
    try {
      setResource(await client.data<PlanningRow>(path));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải version");
    }
  }, [client, hydrated, path]);

  useEffect(() => void load(), [load]);

  const runAction = useCallback(async () => {
    if (!resource || !action) return;
    const actionPath =
      kind === "targets"
        ? planningApi.targetAction(id, action)
        : planningApi.forecastAction(id, action);
    await client.data(actionPath, {
      method: "POST",
      expectedVersion: resource.resourceVersion,
      body: { schemaVersion: 1, expectedResourceVersion: resource.resourceVersion, reason },
    });
    setAction(undefined);
    setReason("");
    await load();
  }, [action, client, id, kind, load, reason, resource]);

  return { resource, error, action, setAction, reason, setReason, runAction };
}
