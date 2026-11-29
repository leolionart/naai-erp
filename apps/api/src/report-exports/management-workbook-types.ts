export type ManagementRevenueRow = Readonly<{
  date: string;
  sourceType: "sales_invoice" | "revenue_recognition" | "customer_receipt";
  reference: string;
  customerName: string;
  projectName?: string;
  contractReference?: string;
  invoicedMinor: string;
  recognizedMinor: string;
  collectedMinor: string;
  /** Output VAT from the canonical sales document; zero for non-invoice sources. */
  taxMinor?: string;
  state: string;
}>;

export type ManagementReceivableRow = Readonly<{
  customerName: string;
  documentNumber: string;
  projectName?: string;
  documentDate: string;
  dueDate: string;
  grossMinor: string;
  collectedMinor: string;
  outstandingMinor: string;
  agingBucket: string;
  state: string;
}>;

export type ManagementExpenseRow = Readonly<{
  date: string;
  sourceType: "purchase_invoice" | "expense";
  reference: string;
  supplierOrPayeeName?: string;
  projectName?: string;
  categoryName: string;
  description: string;
  netMinor: string;
  taxMinor: string;
  grossMinor: string;
  fundingSource?: string;
  state: string;
}>;

export type ManagementMonthlyMetricRow = Readonly<{
  month: string;
  invoicedRevenueMinor: string;
  recognizedRevenueMinor: string;
  collectedRevenueMinor: string;
  expenseMinor: string;
  accountingProfitMinor: string;
  receivableMinor: string;
  outputVatMinor: string;
  inputVatMinor: string;
}>;

export type ManagementPlanRow = Readonly<{
  month: string;
  revenueTargetMinor: string;
  forecastRevenueMinor: string;
  actualRevenueMinor: string;
  forecastExpenseMinor: string;
  actualExpenseMinor: string;
  forecastClosingCashMinor?: string;
  actualClosingCashMinor?: string;
  state: string;
}>;

export type ManagementExpenseCategoryRow = Readonly<{
  month: string;
  categoryCode: string;
  categoryName: string;
  amountMinor: string;
}>;

export type ManagementControl = Readonly<{
  name: string;
  value: string;
  status: "pass" | "warning" | "unavailable";
  note: string;
}>;

export type ManagementWorkbookInput = Readonly<{
  organizationId: string;
  organizationName: string;
  startsOn: string;
  endsOn: string;
  asOfDate: string;
  revenue: readonly ManagementRevenueRow[];
  receivables: readonly ManagementReceivableRow[];
  expenses: readonly ManagementExpenseRow[];
  monthlyMetrics: readonly ManagementMonthlyMetricRow[];
  plans: readonly ManagementPlanRow[];
  expenseCategories: readonly ManagementExpenseCategoryRow[];
  controls?: readonly ManagementControl[];
  dashboard?: Readonly<{
    asOf: string;
    financials: Readonly<{
      revenueMinor: string;
      expenseMinor: string;
      netProfitMinor: string;
      cashAndBankMinor: string;
      totalCompanyFundsMinor?: string;
      companyFundsReconciliationGapMinor?: string;
      bankAvailableMinor?: string;
      cashOnHandMinor?: string;
      ownerPayableMinor: string;
      ownerHoldsCompanyFundsMinor?: string;
      netCompanyFundsMinor: string;
      taxableProfitMinor: string;
      corporateIncomeTaxMinor: string | null;
      corporateIncomeTaxRateBps?: number | null;
      monthly: readonly Readonly<{
        period: string;
        revenueMinor: string;
        expenseMinor: string;
        netProfitMinor: string;
      }>[];
    }>;
    collections: Readonly<{ receivablesMinor: string }>;
  }>;
}>;
