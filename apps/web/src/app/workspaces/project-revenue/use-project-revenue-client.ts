"use client";

import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  createApiClient,
  DEFAULT_API_CONNECTION,
  loadApiToken,
  loadConnectionSettings,
  projectRevenueApi,
  type ApiConnectionSettingsV1,
  type BudgetVersion,
  type MilestoneAcceptance,
  type RecognitionEvent,
  type RevenueAxes,
  type ScopeChange,
} from "@/lib/api";
import {
  buildBudgetCreateBody,
  mapRevenueAxesWire,
  resolveRevenueResourcePath,
} from "./project-revenue-helpers";

export interface RevenueDetailResource {
  id: string;
  state: string;
  resourceVersion: string;
  nextActions: readonly string[];
  title?: string;
  name?: string;
  [key: string]: unknown;
}

export function useProjectRevenueClient() {
  const [connection, setConnection] = useState<ApiConnectionSettingsV1>(DEFAULT_API_CONNECTION);
  const [token, setToken] = useState("");
  useEffect(() => {
    setConnection(loadConnectionSettings(localStorage));
    setToken(loadApiToken(sessionStorage));
  }, []);
  return useMemo(
    () => createApiClient({ connection: () => connection, token: () => token }),
    [connection, token],
  );
}

export function useProjectBudgetData(projectId: string, asOf: string) {
  const client = useProjectRevenueClient();
  const [rows, setRows] = useState<BudgetVersion[]>([]);
  const [axes, setAxes] = useState<RevenueAxes>();
  const [dialog, setDialog] = useState(false);

  const load = useCallback(async () => {
    try {
      const [budgets, axesResult] = await Promise.all([
        client
          .data<{ items: readonly BudgetVersion[] }>(projectRevenueApi.budgets(projectId))
          .catch(() => ({ items: [] })),
        client
          .data<Record<string, string | boolean>>(projectRevenueApi.axes(projectId, asOf))
          .then((wire) => mapRevenueAxesWire(wire, asOf))
          .catch(() => undefined),
      ]);
      setRows([...(budgets?.items ?? [])]);
      if (axesResult) setAxes(axesResult);
    } catch {
      setRows([]);
    }
  }, [asOf, client, projectId]);

  useEffect(() => void load(), [load]);

  const createBudget = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget);
      await client.data(projectRevenueApi.budgets(projectId), {
        method: "POST",
        body: buildBudgetCreateBody(projectId, rows.length, formData),
      });
      setDialog(false);
      await load();
    },
    [client, load, projectId, rows.length],
  );

  return { rows, axes, dialog, setDialog, createBudget };
}

export function useScopeChangesData() {
  const client = useProjectRevenueClient();
  const [rows, setRows] = useState<ScopeChange[]>([]);
  const load = useCallback(
    async () =>
      setRows([
        ...(await client.data<{ items: readonly ScopeChange[] }>(projectRevenueApi.scopeChanges))
          .items,
      ]),
    [client],
  );
  useEffect(() => void load(), [load]);
  return { rows };
}

export function useRevenueRecognitionData() {
  const client = useProjectRevenueClient();
  const [events, setEvents] = useState<RecognitionEvent[]>([]);
  const [acceptances, setAcceptances] = useState<MilestoneAcceptance[]>([]);
  const load = useCallback(async () => {
    const [eventsRes, acceptancesRes] = await Promise.all([
      client.data<{ items: readonly RecognitionEvent[] }>(projectRevenueApi.events),
      client.data<{ items: readonly MilestoneAcceptance[] }>(projectRevenueApi.acceptances),
    ]);
    setEvents([...eventsRes.items]);
    setAcceptances([...acceptancesRes.items]);
  }, [client]);
  useEffect(() => void load(), [load]);
  return { events, acceptances };
}

export function useMilestoneAcceptanceData() {
  const client = useProjectRevenueClient();
  const [rows, setRows] = useState<MilestoneAcceptance[]>([]);
  const [dialog, setDialog] = useState(false);

  const load = useCallback(
    async () =>
      setRows([
        ...(
          await client.data<{ items: readonly MilestoneAcceptance[] }>(
            projectRevenueApi.acceptances,
          )
        ).items,
      ]),
    [client],
  );
  useEffect(() => void load(), [load]);

  const createAcceptance = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget);
      await client.data(projectRevenueApi.acceptances, {
        method: "POST",
        body: {
          schemaVersion: 1,
          milestoneId: formData.get("milestoneId"),
          reason: formData.get("reason"),
        },
      });
      setDialog(false);
      await load();
    },
    [client, load],
  );

  return { rows, dialog, setDialog, createAcceptance };
}

export function useResourceDetailData(kind: "budget" | "scope" | "recognition", id: string) {
  const client = useProjectRevenueClient();
  const [resource, setResource] = useState<RevenueDetailResource>();
  const path = resolveRevenueResourcePath(kind, id);
  const load = useCallback(
    async () => setResource(await client.data<RevenueDetailResource>(path)),
    [client, path],
  );
  useEffect(() => void load(), [load]);
  return { resource, path, load };
}
