import { type ReportSnapshot } from "@naai-erp/domain";
import type { ReportExportContext } from "./report-export.types.js";
import type { PgReportExportStore } from "./pg-report-export.store.js";

export async function accountingSheetsOperation(
  this: PgReportExportStore,
  c: ReportExportContext,
  snapshot: ReportSnapshot,
) {
  const org = c.organizationId;
  const cutoff = snapshot.period.asOfDate;
  const query = (sql: string, dateScoped = true) =>
    this.pool.query(sql, dateScoped ? [org, cutoff] : [org]).then((x) => x.rows);
  const [
    journals,
    journalLines,
    sales,
    purchases,
    expenses,
    docAllocations,
    expenseAllocations,
    bank,
    payments,
    reconciliations,
    reconciliationAllocations,
    accounts,
    parties,
  ] = await Promise.all([
    query(
      `select id,journal_date::text journal_date,description,currency,state::text state,version::text version,reversal_of_id,created_by,approved_by,approved_at::text approved_at,posted_by,posted_at::text posted_at from journal_entries where organization_id=$1 and journal_date<=$2::date order by journal_date,id`,
    ),
    query(
      `select l.journal_id,l.line_number::text line_number,j.journal_date::text journal_date,l.account_code,l.debit_minor::text debit_minor,l.credit_minor::text credit_minor,l.description,l.dimensions from journal_lines l join journal_entries j on j.organization_id=l.organization_id and j.id=l.journal_id where l.organization_id=$1 and j.journal_date<=$2::date order by j.journal_date,l.journal_id,l.line_number`,
    ),
    query(
      `select d.id,d.type::text type,d.state::text state,d.document_number,d.series,d.fiscal_year::text fiscal_year,d.party_id,d.document_date::text document_date,d.due_date::text due_date,d.currency,d.net_minor::text net_minor,d.tax_minor::text tax_minor,d.gross_minor::text gross_minor,d.control_account_code,d.original_document_id,d.reason,d.journal_id,d.version::text version from commercial_documents d left join commercial_documents original on original.organization_id=d.organization_id and original.id=d.original_document_id where d.organization_id=$1 and d.document_date<=$2::date and (d.type='sales_invoice' or (d.type='credit_note' and original.type='sales_invoice')) order by d.document_date,d.id`,
    ),
    query(
      `select id,type::text type,state::text state,document_number,party_id,document_date::text document_date,due_date::text due_date,currency,net_minor::text net_minor,tax_minor::text tax_minor,gross_minor::text gross_minor,control_account_code,journal_id,version::text version from commercial_documents where organization_id=$1 and document_date<=$2::date and type='purchase_invoice' order by document_date,id`,
    ),
    query(
      `select id,expense_class::text expense_class,state::text state,payee_party_id,employee_party_id,expense_date::text expense_date,business_purpose,currency,net_minor::text net_minor,vat_minor::text vat_minor,gross_minor::text gross_minor,counter_account_code,cit_state::text cit_state,vat_state::text vat_state,evidence_checklist,journal_id,version::text version from expenses where organization_id=$1 and expense_date<=$2::date order by expense_date,id`,
    ),
    query(
      `select a.document_id,a.line_number::text line_number,a.allocation_number::text allocation_number,a.amount_minor::text amount_minor,a.dimensions from commercial_document_allocations a join commercial_documents d on d.organization_id=a.organization_id and d.id=a.document_id where a.organization_id=$1 and d.document_date<=$2::date order by a.document_id,a.line_number,a.allocation_number`,
    ),
    query(
      `select a.expense_id,a.line_number::text line_number,a.allocation_number::text allocation_number,a.amount_minor::text amount_minor,a.dimensions from expense_allocations a join expenses e on e.organization_id=a.organization_id and e.id=a.expense_id where a.organization_id=$1 and e.expense_date<=$2::date order by a.expense_id,a.line_number,a.allocation_number`,
    ),
    query(
      `select id,financial_account_id,booking_date::text booking_date,value_date::text value_date,amount_minor::text amount_minor,currency,reference,description,counterparty_name,state::text state,version::text version from bank_transactions where organization_id=$1 and booking_date<=$2::date order by booking_date,id`,
    ),
    query(
      `select p.id,p.bank_transaction_id,p.direction,p.statement_amount_minor::text statement_amount_minor,p.statement_currency,p.current_attempt_number::text current_attempt_number,p.version::text version from payment_reconciliations p join bank_transactions b on b.organization_id=p.organization_id and b.id=p.bank_transaction_id where p.organization_id=$1 and b.booking_date<=$2::date order by b.booking_date,p.id`,
    ),
    query(
      `select r.id,r.reconciliation_id,r.attempt_number::text attempt_number,r.state::text state,r.bank_transaction_id,r.bank_amount_minor::text bank_amount_minor,r.bank_currency,r.base_amount_minor::text base_amount_minor,r.journal_id,r.reversal_journal_id,r.version::text version from reconciliation_attempts r join bank_transactions b on b.organization_id=r.organization_id and b.id=r.bank_transaction_id where r.organization_id=$1 and b.booking_date<=$2::date order by b.booking_date,r.id`,
    ),
    query(
      `select a.id,a.reconciliation_id,a.line_number::text line_number,a.target_type::text target_type,a.commercial_document_id,a.expense_id,a.target_amount_minor::text target_amount_minor,a.target_currency,a.base_amount_minor::text base_amount_minor,a.statement_amount_minor::text statement_amount_minor,a.target_outstanding_before_minor::text target_outstanding_before_minor,a.control_account_code from reconciliation_allocations a join reconciliation_attempts r on r.organization_id=a.organization_id and r.id=a.reconciliation_id join bank_transactions b on b.organization_id=r.organization_id and b.id=r.bank_transaction_id where a.organization_id=$1 and b.booking_date<=$2::date order by b.booking_date,a.id`,
    ),
    query(
      `select code,name,root_type::text root_type,is_control_account,allow_manual_posting from accounts where organization_id=$1 order by code`,
      false,
    ),
    query(
      `select id,display_name,status::text status,normalized_tax_id from parties where organization_id=$1 order by id`,
      false,
    ),
  ]);
  return [
    this.tableSheet("journal_entries", "Journal Entries", journals, [
      "id",
      "journal_date",
      "state",
    ]),
    this.tableSheet("journal_lines", "Journal Lines", journalLines, [
      "journal_id",
      "line_number",
      "account_code",
      "debit_minor",
      "credit_minor",
    ]),
    this.tableSheet("sales_invoices", "Sales Invoices", sales, [
      "id",
      "type",
      "state",
      "document_number",
      "document_date",
      "party_id",
      "net_minor",
      "tax_minor",
      "gross_minor",
    ]),
    this.tableSheet("purchase_invoices", "Purchase Invoices", purchases, [
      "id",
      "state",
      "document_number",
      "document_date",
      "party_id",
      "net_minor",
      "tax_minor",
      "gross_minor",
    ]),
    this.tableSheet("expenses", "Expenses", expenses, [
      "id",
      "state",
      "expense_date",
      "payee_party_id",
      "net_minor",
      "vat_minor",
      "gross_minor",
    ]),
    this.tableSheet("document_allocations", "Invoice Allocations", docAllocations, [
      "document_id",
      "line_number",
      "allocation_number",
      "amount_minor",
      "dimensions",
    ]),
    this.tableSheet("expense_allocations", "Expense Allocations", expenseAllocations, [
      "expense_id",
      "line_number",
      "allocation_number",
      "amount_minor",
      "dimensions",
    ]),
    this.tableSheet("bank_transactions", "Bank Transactions", bank, [
      "id",
      "booking_date",
      "amount_minor",
      "currency",
      "state",
    ]),
    this.tableSheet("payments", "Payments", payments, [
      "id",
      "bank_transaction_id",
      "direction",
      "statement_amount_minor",
      "statement_currency",
    ]),
    this.tableSheet("reconciliations", "Reconciliations", reconciliations, [
      "id",
      "reconciliation_id",
      "state",
      "bank_amount_minor",
      "base_amount_minor",
    ]),
    this.tableSheet(
      "reconciliation_allocations",
      "Payment Allocations",
      reconciliationAllocations,
      [
        "id",
        "reconciliation_id",
        "target_type",
        "commercial_document_id",
        "expense_id",
        "target_amount_minor",
      ],
    ),
    this.tableSheet("accounts", "Accounts", accounts, ["code", "name", "root_type"]),
    this.tableSheet("parties", "Parties", parties, [
      "id",
      "display_name",
      "status",
      "normalized_tax_id",
    ]),
  ];
}
