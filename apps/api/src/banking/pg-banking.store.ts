import type { RawListQuery } from "@naai-erp/contracts";
import {
  listBankImportPage,
  listBankTransactionPage,
  type BankTransactionFilters,
} from "./bank-list.queries.js";
import { Injectable } from "@nestjs/common";
import pg from "pg";
import type { BankingStore } from "./banking.types.js";
import {
  classifyOwnerCurrentMovement,
  readOwnerCurrentMovements,
  summarizeOwnerSettlement,
} from "./owner-current-read-model.js";
import { createAccountOperation, deactivateAccountOperation } from "./bank-account.operation.js";
import {
  importStatementOperation,
  dryRunImportOperation,
} from "./bank-statement-import.operation.js";
import { parseCsvOperation, normalizeRowOperation } from "./bank-statement-parse.operation.js";
import { createOwnerCashWithdrawalOperation } from "./owner-cash-withdrawal.operation.js";
import {
  transitionTransactionOperation,
  assertPostingPeriodAllowedOperation,
} from "./bank-transaction-transition.operation.js";
import {
  replayOperation,
  saveOperation,
  auditOperation,
  outboxOperation,
} from "./bank-store-support.operation.js";

export { classifyOwnerCurrentMovement, summarizeOwnerSettlement };

@Injectable()
export class PgBankingStore implements BankingStore {
  readonly pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  async listAccounts(organizationId: string) {
    const result = await this.pool.query(
      `select organization_id,id,code,kind,display_name,currency,ledger_account_code,bank_code,
              masked_identifier,status,version::text,created_at,updated_at
       from financial_accounts where organization_id=$1 order by code`,
      [organizationId],
    );
    return { items: result.rows };
  }
  async getAccount(organizationId: string, id: string) {
    const result = await this.pool.query(
      `select organization_id,id,code,kind,display_name,currency,ledger_account_code,bank_code,
              masked_identifier,status,version::text,created_at,updated_at
       from financial_accounts where organization_id=$1 and id=$2`,
      [organizationId, id],
    );
    return result.rows[0];
  }
  listImports(organizationId: string, financialAccountId?: string, paging: RawListQuery = {}) {
    return listBankImportPage(this.pool, organizationId, financialAccountId, paging);
  }
  async getImport(organizationId: string, id: string) {
    const result = await this.pool.query(
      `select i.*,coalesce(json_agg(r order by r.row_number) filter(where r.row_number is not null),'[]') rows
       from bank_statement_imports i left join bank_statement_import_rows r
       on r.organization_id=i.organization_id and r.import_id=i.id
       where i.organization_id=$1 and i.id=$2 group by i.organization_id,i.id`,
      [organizationId, id],
    );
    return result.rows[0];
  }
  listTransactions(
    organizationId: string,
    filters: BankTransactionFilters,
    paging: RawListQuery = {},
  ) {
    return listBankTransactionPage(this.pool, organizationId, filters, paging);
  }
  listOwnerCurrentMovements(organizationId: string) {
    return readOwnerCurrentMovements(this.pool, organizationId);
  }
  async getTransaction(organizationId: string, id: string) {
    const result = await this.pool.query(
      `select t.*,
        (select coalesce(json_agg(n order by n.version),'[]') from bank_transaction_normalizations n
         where n.organization_id=t.organization_id and n.transaction_id=t.id) normalizations,
        (select coalesce(json_agg(e order by e.occurred_at),'[]') from bank_transaction_events e
         where e.organization_id=t.organization_id and e.transaction_id=t.id) events
       from bank_transactions t where t.organization_id=$1 and t.id=$2`,
      [organizationId, id],
    );
    return result.rows[0];
  }
  createAccount = createAccountOperation;
  deactivateAccount = deactivateAccountOperation;
  importStatement = importStatementOperation;
  dryRunImport = dryRunImportOperation;
  parseCsv = parseCsvOperation;
  normalizeRow = normalizeRowOperation;
  createOwnerCashWithdrawal = createOwnerCashWithdrawalOperation;
  transitionTransaction = transitionTransactionOperation;
  assertPostingPeriodAllowed = assertPostingPeriodAllowedOperation;
  replay = replayOperation;
  save = saveOperation;
  audit = auditOperation;
  outbox = outboxOperation;
}
