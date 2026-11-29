"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatApiErrorMessage, useAuthenticatedApiClient } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { getCategoryName } from "@/components/forms/document-expense-forms";
import type { WorkflowCreateCapabilities } from "./solopreneur-create-policy";
import {
  MonthlyCategoryStackedChart,
  type StackedCategoryPoint,
} from "@/components/dashboard/monthly-category-stacked-chart";
import { ExpenseOverviewChart } from "@/components/dashboard/expense-overview-chart";
import { buildFocusedRecordChartPoints } from "./focused-record-chart";
import type { Kind, Row, TaggedRow } from "./focused-record-shared";
import {
  CATEGORY_LOOKUP_ENDPOINTS,
  FOCUSED_RECORD_MASTER_DATA_ENDPOINTS,
  config,
  text,
  items,
  partiesByRole,
  tagRow,
  queryFor,
} from "./focused-record-shared";
import {
  buildReclassifyFundingOptions,
  downloadFocusedWorkbook,
  extractCategoryCatalog,
  matchesExpenseCostMode,
  parseExpenseCostMode,
  summarizeFilteredExpenseAmounts,
} from "./focused-record-cost-mode";
import { FocusedRecordErrorAlert } from "./focused-record-alerts";
import { FocusedRecordToolbar, type FocusedRecordSortKey } from "./focused-record-toolbar";
import { sortRecordsNewestFirst } from "./focused-record-sorting";
import {
  DeleteDraftPurchaseInvoiceDialog,
  ReclassifyFundingDialog,
} from "./focused-record-quick-view-dialogs";
import {
  filterFocusedRecordListRows,
  focusedRecordActivityDate,
  sortFocusedRecordListRows,
} from "./focused-record-list/focused-record-list-rows";
import { useFocusedRecordQuickActions } from "./focused-record-list/use-focused-record-quick-actions";
import { FocusedRecordListBody } from "./focused-record-list/focused-record-list-body";
import { FocusedRecordQuickViewDialog } from "./focused-record-list/focused-record-quick-view-dialog";
import { FocusedRecordCreateDialog } from "./focused-record-list/focused-record-create-dialog";

export function FocusedRecordListWorkspace({
  kind,
  initialProjectId,
  initialPartyId,
}: {
  kind: Kind;
  initialProjectId?: string;
  initialPartyId?: string;
}) {
  const { client, connection, token, hasToken, hydrated } = useAuthenticatedApiClient();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [visibleLimit, setVisibleLimit] = useState(50);
  const [sortKey, setSortKey] = useState<"date" | "id" | "party" | "category" | "amount" | "state">(
    "date",
  );
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [parties, setParties] = useState<Row[]>([]);
  const [clients, setClients] = useState<Row[]>([]);
  const [payees, setPayees] = useState<Row[]>([]);
  const [employees, setEmployees] = useState<Row[]>([]);
  const [freelancers, setFreelancers] = useState<Row[]>([]);
  const [projects, setProjects] = useState<Row[]>([]);
  const [financialAccounts, setFinancialAccounts] = useState<Row[] | undefined>();
  const [categoryNames, setCategoryNames] = useState<Readonly<Record<string, string>>>({});
  const [categoryTreatments, setCategoryTreatments] = useState<Readonly<Record<string, string>>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [filters, setFilters] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [workflowCapabilities, setWorkflowCapabilities] = useState<WorkflowCreateCapabilities>();
  const reclassifyFundingOptions = useMemo(
    () => buildReclassifyFundingOptions(financialAccounts),
    [financialAccounts],
  );
  const key = params.toString();
  const invoiceStatus = params.get("invoiceStatus") ?? "all";
  const costMode = kind === "expenses" ? parseExpenseCostMode(params.get("costMode")) : "all";
  const current = config[kind];
  const filteredRows = useMemo(
    () =>
      kind === "expenses" && costMode !== "all"
        ? rows.filter((row) => matchesExpenseCostMode(row, costMode, categoryTreatments))
        : rows,
    [categoryTreatments, costMode, kind, rows],
  );
  const expenseSummary = useMemo(
    () => (kind === "expenses" ? summarizeFilteredExpenseAmounts(filteredRows) : undefined),
    [filteredRows, kind],
  );
  const sortedRows = useMemo(
    () =>
      sortFocusedRecordListRows(filteredRows, { kind, sortKey, sortDirection, projects, parties }),
    [filteredRows, kind, parties, projects, sortDirection, sortKey],
  );
  const toggleSort = (next: FocusedRecordSortKey) => {
    if (sortKey === next) setSortDirection((direction) => (direction === "asc" ? "desc" : "asc"));
    else {
      setSortKey(next);
      setSortDirection(next === "date" ? "desc" : "asc");
    }
  };
  const load = useCallback(async () => {
    if (!hydrated) return;
    setLoading(true);
    setVisibleLimit(50);
    setLoadError("");
    if (!hasToken) {
      setRows([]);
      setLoadError(formatApiErrorMessage("AUTH_REQUIRED"));
      setLoading(false);
      return;
    }
    try {
      const sourceParams = new URLSearchParams(key);
      // The period navigator defaults to the current calendar year even when
      // the URL has not been materialized yet. Keep the data query in sync so
      // the initial view never mixes records from prior years.
      if (
        !sourceParams.has("startsOn") &&
        !sourceParams.has("endsOn") &&
        !initialProjectId &&
        !initialPartyId
      ) {
        const year = new Date().getFullYear();
        sourceParams.set("startsOn", `${year}-01-01`);
        sourceParams.set("endsOn", `${year}-12-31`);
      }
      if (initialProjectId && !sourceParams.has("projectId")) {
        sourceParams.set("projectId", initialProjectId);
      }
      if (initialPartyId && !sourceParams.has("partyId")) {
        sourceParams.set("partyId", initialPartyId);
      }
      const includePresent = invoiceStatus !== "missing";
      const includeMissing = invoiceStatus !== "present";
      const documentParams = new URLSearchParams(sourceParams);
      if (kind === "expenses") {
        documentParams.set("type", "purchase_invoice");
        const payeePartyId = sourceParams.get("payeePartyId");
        if (payeePartyId && payeePartyId !== "unclassified")
          documentParams.set("partyId", payeePartyId);
      } else if (!new Set(["sales_invoice", "credit_note"]).has(documentParams.get("type") ?? ""))
        documentParams.delete("type");
      const recognitionQuery = new URLSearchParams();
      for (const name of ["projectId", "state", "startsOn", "endsOn"]) {
        const value = sourceParams.get(name);
        if (value) recognitionQuery.set(name, value);
      }
      const [
        documentsResult,
        expensesResult,
        recognitionResult,
        partiesRes,
        rolesRes,
        projectsRes,
        workflowResult,
        categoryPayloads,
      ] = await Promise.all([
        includePresent
          ? client.dataAll<Row>(`commercial-documents?${queryFor("documents", documentParams)}`)
          : Promise.resolve([] as Row[]),
        kind === "expenses" && includeMissing
          ? client.dataAll<Row>(`expenses?${queryFor("expenses", sourceParams)}`)
          : Promise.resolve([] as Row[]),
        kind === "documents" && includeMissing
          ? client.data<{ items?: Row[] } | Row[]>(`revenue-recognition-events?${recognitionQuery}`)
          : Promise.resolve([] as Row[]),
        client
          .data<{ items?: Row[] } | Row[]>(FOCUSED_RECORD_MASTER_DATA_ENDPOINTS.parties)
          .catch(() => []),
        client
          .data<{ items?: Row[] } | Row[]>(FOCUSED_RECORD_MASTER_DATA_ENDPOINTS.partyRoles)
          .catch(() => []),
        client
          .data<{ items?: Row[] } | Row[]>(FOCUSED_RECORD_MASTER_DATA_ENDPOINTS.projects)
          .catch(() => []),
        client.data<WorkflowCreateCapabilities>("organization-workflow-policy").catch(() => ({})),
        Promise.all(
          CATEGORY_LOOKUP_ENDPOINTS.map((endpoint) =>
            client.data<readonly Row[] | { items?: readonly Row[] }>(endpoint).catch(() => []),
          ),
        ),
      ]);
      setWorkflowCapabilities(workflowResult);
      const catalog = extractCategoryCatalog(categoryPayloads);
      setCategoryNames(catalog.names);
      setCategoryTreatments(catalog.treatments);
      const listedDocuments = documentsResult.filter((row) =>
        kind === "expenses"
          ? text(row, "type") === "purchase_invoice"
          : ["sales_invoice", "credit_note"].includes(text(row, "type")),
      );
      // The list projection already carries the category, so no per-row detail request is needed.
      const listedExpenses = expensesResult;
      const listedRecognitions = Array.isArray(recognitionResult)
        ? recognitionResult
        : (recognitionResult.items ?? []);
      let rawItems: TaggedRow[] = [
        ...listedDocuments.map((row) => tagRow(row, "documents", "present", "invoiced")),
        ...listedExpenses.map((row) => tagRow(row, "expenses", "missing")),
        ...listedRecognitions.map((row) => tagRow(row, "recognition", "missing", "recognized")),
      ];
      rawItems = filterFocusedRecordListRows(rawItems, {
        kind,
        sourceParams,
        initialProjectId,
        initialPartyId,
        projectsRes,
        partiesRes,
      });
      const presentationDate = (row: TaggedRow) =>
        focusedRecordActivityDate(row, kind, projectsRes, partiesRes);
      rawItems = sortRecordsNewestFirst(rawItems, presentationDate);
      setRows(rawItems);
      const listedParties = [...items(partiesRes)];
      const listedRoles = [...items(rolesRes)];
      setParties(listedParties);
      setClients(partiesByRole(listedParties, listedRoles, "client"));
      setProjects([...items(projectsRes)].filter((project) => text(project, "state") !== "closed"));
      if (kind === "expenses") {
        setPayees(partiesByRole(listedParties, listedRoles, "supplier"));
        setFreelancers(partiesByRole(listedParties, listedRoles, "freelancer"));
        setEmployees(partiesByRole(listedParties, listedRoles, "employee"));
      }
    } catch (cause) {
      setLoadError(formatApiErrorMessage(cause, `Không thể tải ${current.singular}.`));
    } finally {
      setLoading(false);
    }
  }, [
    client,
    current,
    hasToken,
    hydrated,
    initialPartyId,
    initialProjectId,
    invoiceStatus,
    key,
    kind,
  ]);
  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (!hydrated || !hasToken) return;
    let cancelled = false;
    void client
      .data<readonly Row[] | { items?: readonly Row[] }>("banking/accounts")
      .then((payload) => {
        if (!cancelled) setFinancialAccounts([...items(payload)]);
      })
      .catch(() => {
        if (!cancelled) setFinancialAccounts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [client, hasToken, hydrated]);
  useEffect(() => {
    if (params.get("create") === "1") setCreateOpen(true);
  }, [params]);

  const quick = useFocusedRecordQuickActions({
    client,
    current,
    load,
    setActionError,
    setLoadError,
    workflowCapabilities,
    reclassifyFundingOptions,
  });

  function setCreateDialogOpen(open: boolean) {
    setCreateOpen(open);
    if (!open) setActionError("");
    if (!open && params.get("create") === "1") {
      const next = new URLSearchParams(params.toString());
      next.delete("create");
      router.replace(`${pathname}${next.size ? `?${next}` : ""}`);
    }
  }

  async function createRecord(body: Row) {
    setCreateBusy(true);
    setActionError("");
    try {
      await client.data<Row>(current.endpoint, { method: "POST", body });
      setCreateDialogOpen(false);
      await load();
      router.refresh();
    } catch (cause) {
      setActionError(formatApiErrorMessage(cause, `Không thể tạo ${current.singular}.`));
    } finally {
      setCreateBusy(false);
    }
  }
  function apply(form: FormData) {
    const query = new URLSearchParams();
    for (const name of kind === "documents"
      ? ["invoiceStatus", "type", "state", "startsOn", "endsOn", "categoryId"]
      : ["invoiceStatus", "class", "state", "startsOn", "endsOn", "categoryId", "accountCode"]) {
      const value = String(form.get(name) ?? "").trim();
      if (value && value !== "all") query.set(name, value);
    }
    if (kind === "expenses" && costMode !== "all") query.set("costMode", costMode);
    const currentQ = params.get("q")?.trim();
    if (currentQ) query.set("q", currentQ);
    const nextQuery = query.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname);
    setFilters(false);
  }
  async function exportWorkbook() {
    setExporting(true);
    setExportError("");
    try {
      await downloadFocusedWorkbook({
        kind,
        paramsKey: key,
        initialProjectId,
        initialPartyId,
        baseUrl: connection.baseUrl,
        organizationId: connection.organizationId,
        token,
      });
    } catch (cause) {
      setExportError(formatApiErrorMessage(cause, "Không thể export workbook."));
    } finally {
      setExporting(false);
    }
  }
  const resolveCategoryName = useCallback(
    (code?: string) => {
      if (!code) return "";
      return categoryNames[code] || getCategoryName(code);
    },
    [categoryNames],
  );
  const points: readonly StackedCategoryPoint[] = buildFocusedRecordChartPoints(
    filteredRows,
    resolveCategoryName,
  );

  return (
    <div className="flex flex-col gap-6">
      {!loading && filteredRows.length > 0 ? (
        kind === "expenses" ? (
          <ExpenseOverviewChart rows={filteredRows} resolveCategoryName={resolveCategoryName} />
        ) : (
          <MonthlyCategoryStackedChart
            title="Hoạt động doanh thu theo tháng"
            description="Các trục đã xuất hóa đơn và đã ghi nhận được trình bày riêng, không cộng gộp thành một chỉ tiêu."
            points={points}
          />
        )
      ) : null}

      <FocusedRecordToolbar
        kind={kind}
        totalCount={filteredRows.length}
        unfilteredCount={rows.length}
        visibleCount={Math.min(visibleLimit, sortedRows.length)}
        paramsKey={key}
        costMode={costMode}
        onCostModeChange={(nextMode) => {
          const next = new URLSearchParams(key);
          if (nextMode === "all") next.delete("costMode");
          else next.set("costMode", nextMode);
          const query = next.toString();
          router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
        }}
        expenseSummary={expenseSummary}
        filtersOpen={filters}
        onFiltersOpenChange={setFilters}
        onApplyFilters={apply}
        onSearch={(q) => {
          const next = new URLSearchParams(key);
          if (q) next.set("q", q);
          else next.delete("q");
          const query = next.toString();
          router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
        }}
        hasToken={hasToken}
        exporting={exporting}
        onExport={exportWorkbook}
        onOpenCreate={() => setCreateDialogOpen(true)}
      />
      <FocusedRecordErrorAlert kind="load" message={loadError} />
      {!createOpen && !quick.quickRecord && !quick.deleteInvoiceOpen && !quick.reclassifyOpen ? (
        <FocusedRecordErrorAlert kind="action" message={actionError} />
      ) : null}
      <FocusedRecordErrorAlert kind="export" message={exportError} />
      <FocusedRecordCreateDialog
        kind={kind}
        current={current}
        open={createOpen}
        onOpenChange={setCreateDialogOpen}
        actionError={actionError}
        createBusy={createBusy}
        workflowCapabilities={workflowCapabilities}
        clients={clients}
        payees={payees}
        parties={parties}
        employees={employees}
        freelancers={freelancers}
        projects={projects}
        onSubmit={(body) => void createRecord(body)}
      />
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <FocusedRecordListBody
            kind={kind}
            loading={loading}
            sortedRows={sortedRows}
            visibleLimit={visibleLimit}
            onLoadMore={() => setVisibleLimit((currentLimit) => currentLimit + 50)}
            projects={projects}
            parties={parties}
            current={current}
            resolveCategoryName={resolveCategoryName}
            sortKey={sortKey}
            sortDirection={sortDirection}
            onToggleSort={toggleSort}
            onOpenQuickView={quick.openQuickView}
          />
        </CardContent>
      </Card>
      <FocusedRecordQuickViewDialog
        kind={kind}
        current={current}
        quick={quick}
        actionError={actionError}
        setActionError={setActionError}
        load={load}
        clients={clients}
        payees={payees}
        parties={parties}
        employees={employees}
        freelancers={freelancers}
        projects={projects}
        reclassifyFundingOptions={reclassifyFundingOptions}
      />
      <DeleteDraftPurchaseInvoiceDialog
        open={quick.deleteInvoiceOpen}
        onOpenChange={(open) => {
          quick.setDeleteInvoiceOpen(open);
          if (!open) {
            quick.setDeleteInvoiceReason("");
            setActionError("");
          }
        }}
        reason={quick.deleteInvoiceReason}
        onReasonChange={quick.setDeleteInvoiceReason}
        busy={quick.quickBusy}
        error={actionError}
        onConfirm={() => void quick.deleteQuickPurchaseInvoice()}
      />
      <ReclassifyFundingDialog
        open={quick.reclassifyOpen}
        onOpenChange={(open) => {
          quick.setReclassifyOpen(open);
          if (!open) {
            quick.setReclassifyReason("");
            setActionError("");
          }
        }}
        quickRecord={quick.quickRecord}
        options={reclassifyFundingOptions}
        targetAccount={quick.reclassifyTargetAccount}
        onTargetAccountChange={quick.setReclassifyTargetAccount}
        reason={quick.reclassifyReason}
        onReasonChange={quick.setReclassifyReason}
        busy={quick.quickBusy}
        error={actionError}
        onConfirm={() => void quick.reclassifyFunding()}
      />
    </div>
  );
}
