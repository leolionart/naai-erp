"use client";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CreateAccountDialog,
  CreateJournalDialog,
  DeactivateAccountDialog,
  JournalReasonDialog,
} from "../ledger-master-dialogs";
import { AccountSection, ResourceSection } from "./ledger-master-catalog-sections";
import { JournalSection } from "./ledger-master-journal-section";
import { type Section, TODAY } from "./ledger-master-queries";
import { ReportSection } from "./ledger-master-report-section";
import { useLedgerMasterData } from "./use-ledger-master-data";

export function LedgerMasterWorkspace({
  initialSection = "journals",
  allowedSections = ["journals", "reports", "accounts", "resources"],
  title = "Sổ kế toán & dữ liệu nền",
  description = "Thao tác thân thiện qua REST v1; quyền, maker-checker, audit và idempotency do server thực thi.",
}: {
  initialSection?: Section;
  allowedSections?: readonly Section[];
  title?: string;
  description?: string;
}) {
  const {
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
  } = useLedgerMasterData(initialSection);

  return (
    <Card aria-label="Ledger and master data workspace" className="min-w-0">
      <CardHeader className="grid-cols-1 has-data-[slot=card-action]:grid-cols-1 sm:has-data-[slot=card-action]:grid-cols-[1fr_auto]">
        <CardTitle className="min-w-0">{title}</CardTitle>
        <CardDescription className="min-w-0">{description}</CardDescription>
        <CardAction className="col-start-1 row-start-3 row-span-1 flex w-full flex-wrap items-center justify-self-stretch gap-2 sm:col-start-2 sm:row-start-1 sm:row-span-2 sm:w-auto sm:flex-nowrap sm:justify-self-end [&>button]:min-w-0 [&>button]:flex-1 sm:[&>button]:flex-none">
          {section === "accounts" && (
            <CreateAccountDialog onCreate={(data) => void createAccount(data)} busy={busy} />
          )}
          {section === "journals" && (
            <CreateJournalDialog
              defaultDate={TODAY}
              onCreate={(body) => void createJournal(body)}
              busy={busy}
            />
          )}
          <Button
            variant="outline"
            type="button"
            onClick={() => void loadCurrent()}
            disabled={busy}
          >
            {busy ? "Đang tải…" : "Tải dữ liệu"}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Phân hệ kế toán"
        >
          {allowedSections.map((item) => (
            <Button
              key={item}
              type="button"
              role="tab"
              aria-selected={section === item}
              variant={section === item ? "default" : "ghost"}
              onClick={() => setSection(item)}
            >
              {item === "journals"
                ? "Bút toán"
                : item === "reports"
                  ? "Sổ & báo cáo"
                  : item === "accounts"
                    ? "Tài khoản"
                    : "Danh mục khác"}
            </Button>
          ))}
        </div>
        <Alert
          variant={notice.includes("Không") || notice.includes("HTTP") ? "destructive" : "default"}
        >
          <AlertDescription>{notice}</AlertDescription>
        </Alert>

        {section === "journals" ? (
          <JournalSection
            journals={journals}
            selected={selectedJournal}
            busy={busy}
            onSelect={setSelectedJournal}
            onAction={journalAction}
          />
        ) : section === "reports" ? (
          <ReportSection
            range={reportRange}
            onRange={setReportRange}
            trialBalance={trialBalance}
            generalLedger={generalLedger}
            onLoad={() => void run(loadReports)}
            busy={busy}
          />
        ) : section === "accounts" ? (
          <AccountSection
            accounts={accounts}
            selected={selectedAccount}
            busy={busy}
            onSelect={setSelectedAccount}
            onDeactivate={requestDeactivateAccount}
          />
        ) : (
          <ResourceSection
            resources={resources}
            resourceName={resourceName}
            onResourceName={setResourceName}
            rows={resourceRows}
            onLoad={() => void run(loadResources)}
            busy={busy}
          />
        )}
        <JournalReasonDialog
          pending={pendingJournalReason}
          busy={busy}
          onClose={() => setPendingJournalReason(undefined)}
          onConfirm={(reason) => {
            if (!pendingJournalReason) return;
            const current = pendingJournalReason;
            setPendingJournalReason(undefined);
            void executeJournalAction(current.journalId, current.action, reason);
          }}
        />
        <DeactivateAccountDialog
          accountCode={deactivatingAccountCode}
          busy={busy}
          onClose={() => setDeactivatingAccountCode(undefined)}
          onConfirm={() => {
            if (deactivatingAccountCode) {
              void confirmDeactivateAccount(deactivatingAccountCode);
            }
          }}
        />
      </CardContent>
    </Card>
  );
}
