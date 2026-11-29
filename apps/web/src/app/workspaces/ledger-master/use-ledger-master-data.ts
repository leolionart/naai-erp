"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  loadApiToken,
  loadConnectionSettings,
  saveApiToken,
  saveConnectionSettings,
} from "@/lib/api/connection";
import { fetchAllPages } from "@/lib/api/paging";
import type { PendingJournalReasonAction } from "../ledger-master-dialogs";
import {
  type ApiEnvelope,
  type ApiRow,
  type Section,
  TODAY,
  encodedMasterDataKey,
  field,
  normalizeResourceDefinitions,
  rowsFrom,
} from "./ledger-master-queries";

export function useLedgerMasterData(initialSection: Section) {
  const [section, setSection] = useState<Section>(initialSection);
  const [baseUrl, setBaseUrl] = useState("http://localhost:3001");
  const [organizationId, setOrganizationId] = useState("naai");
  const [token, setToken] = useState("");

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("Kết nối API rồi chọn Tải dữ liệu.");
  const [journals, setJournals] = useState<ApiRow[]>([]);
  const [accounts, setAccounts] = useState<ApiRow[]>([]);
  const [resources, setResources] = useState<ApiRow[]>([]);
  const [resourceName, setResourceName] = useState("parties");
  const [resourceRows, setResourceRows] = useState<ApiRow[]>([]);
  const [selectedJournal, setSelectedJournal] = useState<ApiRow>();
  const [selectedAccount, setSelectedAccount] = useState<ApiRow>();
  const [pendingJournalReason, setPendingJournalReason] = useState<PendingJournalReasonAction>();
  const [deactivatingAccountCode, setDeactivatingAccountCode] = useState<string>();
  const [trialBalance, setTrialBalance] = useState<ApiRow[]>([]);
  const [generalLedger, setGeneralLedger] = useState<ApiRow[]>([]);
  const [reportRange, setReportRange] = useState({
    from: `${TODAY.slice(0, 4)}-01-01`,
    to: TODAY,
    accountCode: "",
  });
  const idempotencyKeys = useRef(new Map<string, string>());

  useEffect(() => {
    const settings = loadConnectionSettings(window.localStorage);
    setBaseUrl(settings.baseUrl);
    setOrganizationId(settings.organizationId);
    setToken(loadApiToken(window.sessionStorage));
  }, []);

  const apiRoot = useMemo(
    () =>
      `${baseUrl.replace(/\/$/, "")}/api/v1/organizations/${encodeURIComponent(organizationId)}`,
    [baseUrl, organizationId],
  );

  function persistSettings() {
    saveConnectionSettings(window.localStorage, { version: 1, baseUrl, organizationId });
    saveApiToken(window.sessionStorage, token);
  }

  async function request(
    path: string,
    options: {
      method?: "GET" | "POST" | "PATCH";
      body?: unknown;
      mutationKey?: string;
      version?: string;
    } = {},
  ): Promise<ApiEnvelope> {
    persistSettings();
    const method = options.method ?? "GET";
    const operationKey =
      options.mutationKey ?? `${method}:${path}:${JSON.stringify(options.body ?? {})}`;
    const idempotencyKey =
      method === "GET"
        ? undefined
        : (idempotencyKeys.current.get(operationKey) ?? crypto.randomUUID());
    if (idempotencyKey) idempotencyKeys.current.set(operationKey, idempotencyKey);
    const response = await fetch(`${apiRoot}/${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        "content-type": "application/json",
        "x-correlation-id": crypto.randomUUID(),
        ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
        ...(options.version ? { "if-match": options.version } : {}),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
    const payload = (await response.json()) as ApiEnvelope;
    if (!response.ok) {
      const error = payload.error as ApiRow | undefined;
      throw new Error(String(error?.message ?? `HTTP ${response.status}`));
    }
    if (idempotencyKey) idempotencyKeys.current.delete(operationKey);
    return payload;
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Không thể hoàn tất yêu cầu.");
    } finally {
      setBusy(false);
    }
  }

  async function loadJournals() {
    const items = rowsFrom(await fetchAllPages((path) => request(path), "journals"));
    setJournals(items);
    setNotice(`Đã tải ${items.length} bút toán.`);
  }

  async function loadAccounts() {
    const payload = await request("master-data/accounts");
    const items = rowsFrom(payload);
    setAccounts(items);
    setNotice(`Đã tải ${items.length} tài khoản.`);
  }

  async function loadResources() {
    const [definitions, values] = await Promise.all([
      request("master-data/resources"),
      request(`master-data/${encodeURIComponent(resourceName)}`),
    ]);
    setResources(normalizeResourceDefinitions(definitions.data));
    const items = rowsFrom(values);
    setResourceRows(items);
    setNotice(`Đã tải ${items.length} bản ghi ${resourceName}.`);
  }

  async function loadReports() {
    const query = new URLSearchParams({ from: reportRange.from, to: reportRange.to });
    const ledgerQuery = new URLSearchParams(query);
    if (reportRange.accountCode.trim())
      ledgerQuery.set("accountCode", reportRange.accountCode.trim());
    const [trial, ledger] = await Promise.all([
      request(`reports/trial-balance?${query}`),
      request(`reports/general-ledger?${ledgerQuery}`),
    ]);
    setTrialBalance(rowsFrom(trial));
    setGeneralLedger(rowsFrom(ledger));
    setNotice("Đã tải Trial Balance và General Ledger từ cùng khoảng kỳ.");
  }

  async function loadCurrent() {
    await run(async () => {
      if (section === "journals") return loadJournals();
      if (section === "reports") return loadReports();
      if (section === "accounts") return loadAccounts();
      return loadResources();
    });
  }

  useEffect(() => {
    if (token) void loadCurrent();
  }, [section, resourceName, token]);

  async function executeJournalAction(
    journalId: string,
    action: "approve" | "post" | "reverse",
    reason?: string,
  ) {
    await run(async () => {
      await request(`journals/${encodeURIComponent(journalId)}/${action}`, {
        method: "POST",
        body:
          action === "reverse"
            ? { reason, reversalDate: TODAY, reversalJournalId: `${journalId}-reversal` }
            : action === "approve"
              ? { reason }
              : {},
      });
      setSelectedJournal(undefined);
      await loadJournals();
    });
  }

  function journalAction(action: "approve" | "post" | "reverse") {
    const id = String(selectedJournal?.id ?? "");
    if (!id) return;
    if (action === "post") {
      void executeJournalAction(id, "post");
      return;
    }
    setPendingJournalReason({ action, journalId: id });
  }

  function requestDeactivateAccount() {
    const code = String(field(selectedAccount ?? {}, "code") ?? "");
    if (!code) return;
    setDeactivatingAccountCode(code);
  }

  async function confirmDeactivateAccount(code: string) {
    setDeactivatingAccountCode(undefined);
    await run(async () => {
      await request(
        `master-data/accounts/${encodeURIComponent(encodedMasterDataKey({ code }))}/deactivate`,
        { method: "POST", body: { data: {} } },
      );
      setSelectedAccount(undefined);
      await loadAccounts();
    });
  }

  async function createAccount(data: ApiRow) {
    await run(async () => {
      await request("master-data/accounts", { method: "POST", body: { data } });
      await loadAccounts();
    });
  }

  async function createJournal(body: ApiRow) {
    await run(async () => {
      await request("journals", { method: "POST", body });
      await loadJournals();
    });
  }

  return {
    section,
    setSection,
    busy,
    notice,
    journals,
    accounts,
    resources,
    resourceName,
    setResourceName,
    resourceRows,
    selectedJournal,
    setSelectedJournal,
    selectedAccount,
    setSelectedAccount,
    pendingJournalReason,
    setPendingJournalReason,
    deactivatingAccountCode,
    setDeactivatingAccountCode,
    trialBalance,
    generalLedger,
    reportRange,
    setReportRange,
    run,
    loadReports,
    loadResources,
    loadCurrent,
    executeJournalAction,
    journalAction,
    requestDeactivateAccount,
    confirmDeactivateAccount,
    createAccount,
    createJournal,
  };
}
