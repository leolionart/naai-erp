import { useEffect, useMemo, useState } from "react";
import { useAuthenticatedApiClient } from "@/lib/api";
import type {
  BackupHistoryRecord,
  ExportRecord,
  ImportRecord,
} from "./portable-data-package-types";

const today = () => new Date().toISOString().slice(0, 10);

export function usePortableDataPackage() {
  const { client, connection, token, hydrated, hasToken } = useAuthenticatedApiClient();
  const [asOf, setAsOf] = useState(today);
  const [file, setFile] = useState<File>();
  const [exported, setExported] = useState<ExportRecord>();
  const [history, setHistory] = useState<readonly BackupHistoryRecord[]>([]);
  const [imported, setImported] = useState<ImportRecord>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BackupHistoryRecord>();

  const root = `${connection.baseUrl}/api/v1/organizations/${encodeURIComponent(connection.organizationId)}/portable-data-packages`;
  const authHeaders = useMemo(
    () => ({ authorization: `Bearer ${token}`, "x-correlation-id": crypto.randomUUID() }),
    [token],
  );

  useEffect(() => {
    if (!hydrated || !hasToken) return;
    void client
      .data<readonly BackupHistoryRecord[]>("portable-data-packages/exports?limit=20")
      .then(setHistory)
      .catch(() => undefined);
  }, [client, hasToken, hydrated, exported]);

  async function jsonFetch<T>(path: string, init: RequestInit) {
    const response = await fetch(`${root}/${path}`, init);
    const payload = (await response.json()) as { data?: T; error?: { message?: string } };
    if (!response.ok) throw new Error(payload.error?.message ?? `HTTP ${response.status}`);
    return (payload.data ?? payload) as T;
  }

  async function createExport() {
    setBusy("export");
    setError("");
    try {
      setExported(
        await client.data<ExportRecord>("portable-data-packages/exports", {
          method: "POST",
          body: { asOf, format: "xlsx" },
        }),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy("");
    }
  }

  async function downloadExport() {
    if (!exported) return;
    setBusy("download");
    setError("");
    try {
      const response = await fetch(
        `${root}/exports/${encodeURIComponent(exported.packageId)}/download`,
        { headers: authHeaders },
      );
      if (!response.ok) throw new Error(`Không thể tải file: HTTP ${response.status}`);
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = exported.filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy("");
    }
  }

  async function downloadPackage(item: BackupHistoryRecord) {
    setBusy("download");
    try {
      const response = await fetch(
        `${root}/exports/${encodeURIComponent(item.packageId)}/download`,
        {
          headers: authHeaders,
        },
      );
      if (!response.ok) throw new Error(`Không thể tải file: HTTP ${response.status}`);
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = item.filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy("");
    }
  }

  async function deletePackage(item: BackupHistoryRecord) {
    setBusy("delete");
    try {
      await jsonFetch(`exports/${encodeURIComponent(item.packageId)}`, {
        method: "DELETE",
        headers: { ...authHeaders, "idempotency-key": crypto.randomUUID() },
      });
      setHistory((items) => items.filter((entry) => entry.packageId !== item.packageId));
      setDeleteTarget(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy("");
    }
  }

  async function upload(action: "inventory" | "dry-run") {
    if (!file) return;
    setBusy(action);
    setError("");
    try {
      const form = new FormData();
      form.set("workbook", file);
      setImported(
        await jsonFetch<ImportRecord>(`imports/${action}`, {
          method: "POST",
          headers: { ...authHeaders, "idempotency-key": crypto.randomUUID() },
          body: form,
        }),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy("");
    }
  }

  async function commit() {
    if (!imported?.dryRunId) return;
    setConfirmOpen(false);
    setBusy("commit");
    setError("");
    try {
      setImported(
        await jsonFetch<ImportRecord>(`imports/${encodeURIComponent(imported.importId)}/commit`, {
          method: "POST",
          headers: {
            ...authHeaders,
            "content-type": "application/json",
            "idempotency-key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            dryRunId: imported.dryRunId,
            workbookSha256: imported.workbookSha256,
          }),
        }),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy("");
    }
  }

  return {
    asOf,
    setAsOf,
    file,
    setFile,
    exported,
    history,
    imported,
    setImported,
    busy,
    error,
    confirmOpen,
    setConfirmOpen,
    deleteTarget,
    setDeleteTarget,
    hydrated,
    hasToken,
    createExport,
    downloadExport,
    downloadPackage,
    deletePackage,
    upload,
    commit,
  };
}
