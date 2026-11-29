"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuthenticatedApiClient } from "@/lib/api";
import { resolveProjectDirectoryPeriod } from "../business-directory-filters";
import {
  type DirectoryKind,
  type DirectoryPage,
  type DirectoryRow,
  masterDataKey,
  rowValue,
} from "./directory-presentation";

export function useBusinessDirectoryData(
  kind: DirectoryKind,
  searchParams: Pick<URLSearchParams, "get">,
) {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const [rows, setRows] = useState<readonly DirectoryRow[]>([]);
  const [relatedRows, setRelatedRows] = useState<readonly DirectoryRow[]>([]);
  const [projectFinancials, setProjectFinancials] = useState<readonly DirectoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingProjectId, setUpdatingProjectId] = useState("");

  const load = useCallback(async () => {
    if (!hydrated) return;
    setLoading(true);
    setError("");
    if (!hasToken) {
      setRows([]);
      setError("AUTH_REQUIRED");
      setLoading(false);
      return;
    }
    try {
      const resource = kind === "customers" ? "parties" : "projects";
      const page = await client.data<DirectoryPage>(`master-data/${resource}`);
      if (kind === "projects") {
        setRows(page.items);
        const today = new Date().toISOString().slice(0, 10);
        const period = resolveProjectDirectoryPeriod(searchParams, today);
        const [parties, dashboard] = await Promise.all([
          client.data<DirectoryPage>("master-data/parties"),
          client.data<{ backlog?: { projects?: readonly DirectoryRow[] } }>(
            `reports/operating-dashboard?asOf=${today}&startsOn=${period.startsOn}&endsOn=${period.endsOn}&limit=50`,
          ),
        ]);
        setRelatedRows(parties.items);
        setProjectFinancials(dashboard.backlog?.projects ?? []);
      } else {
        const [roles, projects] = await Promise.all([
          client.data<DirectoryPage>("master-data/party-roles"),
          client.data<DirectoryPage>("master-data/projects"),
        ]);
        const customerIds = new Set(
          roles.items
            .filter((row) => rowValue(row, "role") === "client")
            .map((row) => rowValue(row, "party_id")),
        );
        setRows(
          page.items.filter(
            (row) => rowValue(row, "status") !== "inactive" && customerIds.has(rowValue(row, "id")),
          ),
        );
        setRelatedRows(projects.items);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể tải dữ liệu.");
    } finally {
      setLoading(false);
    }
  }, [client, hasToken, hydrated, kind, searchParams]);

  useEffect(() => void load(), [load]);

  const updateProjectState = useCallback(
    async (project: DirectoryRow, state: string) => {
      const id = rowValue(project, "id");
      const previousState = rowValue(project, "state");
      if (!id || state === previousState || updatingProjectId) return;
      setUpdatingProjectId(id);
      setError("");
      try {
        await client.data(`master-data/projects/${masterDataKey(id)}`, {
          method: "PATCH",
          body: { data: { state } },
          ...(rowValue(project, "resource_version")
            ? { expectedVersion: rowValue(project, "resource_version") }
            : {}),
        });
        await load();
      } catch (caught) {
        setRows((current) =>
          current.map((row) =>
            rowValue(row, "id") === id ? { ...row, state: previousState } : row,
          ),
        );
        setError(caught instanceof Error ? caught.message : "Không thể cập nhật trạng thái dự án.");
      } finally {
        setUpdatingProjectId("");
      }
    },
    [client, load, updatingProjectId],
  );

  return {
    client,
    rows,
    relatedRows,
    projectFinancials,
    loading,
    error,
    updatingProjectId,
    load,
    updateProjectState,
  };
}

export function useBusinessRecordData(kind: DirectoryKind, id: string) {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const router = useRouter();
  const [record, setRecord] = useState<DirectoryRow>();
  const [error, setError] = useState("");
  const [clientParty, setClientParty] = useState<DirectoryRow>();
  const [customerProjects, setCustomerProjects] = useState<readonly DirectoryRow[]>([]);
  const [projectContracts, setProjectContracts] = useState<readonly DirectoryRow[]>([]);
  const [projectMilestones, setProjectMilestones] = useState<readonly DirectoryRow[]>([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!hydrated || !hasToken || !id) return;
    const resource = kind === "customers" ? "parties" : "projects";
    setError("");
    void client
      .data<DirectoryRow>(`master-data/${resource}/${masterDataKey(id)}`)
      .then((item) => {
        setRecord(item);
        setError("");
        if (kind === "customers") {
          client
            .data<DirectoryPage>("master-data/projects")
            .then((res) => {
              const items = Array.isArray(res) ? res : (res.items ?? []);
              setCustomerProjects(items.filter((p) => String(p.client_party_id || "") === id));
            })
            .catch(() => setCustomerProjects([]));
        } else {
          const clientId = String(item.client_party_id || "");
          if (clientId) {
            client
              .data<DirectoryRow>(`master-data/parties/${masterDataKey(clientId)}`)
              .then(setClientParty)
              .catch(() => undefined);
          }
          void Promise.all([
            client.data<DirectoryPage>("master-data/contracts"),
            client.data<DirectoryPage>("master-data/milestones"),
          ])
            .then(([contractsPage, milestonesPage]) => {
              const contracts = contractsPage.items.filter(
                (contract) => rowValue(contract, "project_id") === id,
              );
              const contractIds = new Set(contracts.map((contract) => rowValue(contract, "id")));
              setProjectContracts(contracts);
              setProjectMilestones(
                milestonesPage.items.filter((milestone) =>
                  contractIds.has(rowValue(milestone, "contract_id")),
                ),
              );
            })
            .catch(() => {
              setProjectContracts([]);
              setProjectMilestones([]);
            });
        }
      })
      .catch((caught) =>
        setError(caught instanceof Error ? caught.message : "Không thể tải hồ sơ."),
      );
  }, [client, hasToken, hydrated, id, kind]);

  const reloadRecord = useCallback(async () => {
    const resource = kind === "customers" ? "parties" : "projects";
    setRecord(await client.data<DirectoryRow>(`master-data/${resource}/${masterDataKey(id)}`));
  }, [client, id, kind]);

  const deleteProject = useCallback(
    async (reason: string, onFailureClose: () => void) => {
      if (kind === "customers" || !record || !reason.trim()) return;
      setDeleting(true);
      setError("");
      try {
        await client.data(`master-data/projects/${masterDataKey(id)}`, {
          method: "DELETE",
          expectedVersion: rowValue(record, "resource_version"),
          idempotencyKey: `delete-project-${id}`,
          body: { reason: reason.trim() },
        });
        router.push("/projects");
        router.refresh();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Không thể xóa dự án.");
        onFailureClose();
      } finally {
        setDeleting(false);
      }
    },
    [client, id, kind, record, router],
  );

  return {
    client,
    record,
    error,
    clientParty,
    customerProjects,
    projectContracts,
    projectMilestones,
    deleting,
    reloadRecord,
    deleteProject,
  };
}
