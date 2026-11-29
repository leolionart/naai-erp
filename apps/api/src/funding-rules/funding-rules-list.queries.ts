import type { Pool } from "pg";
import {
  PagingError,
  paginate,
  parseListQuery,
  resolveMaxResponseBytes,
  type RawListQuery,
} from "@naai-erp/contracts";
import { countRows, cursorParams, keysetSql, likePattern } from "../common/dated-list.js";
import {
  type DefaultRow,
  type RuleRow,
  toDefaultView,
  toRuleView,
} from "./pg-funding-rules.store.shared.js";

const RULE_SORTS = ["priority_asc", "priority_desc", "date_desc", "date_asc"];

const RULE_SELECT = `select id,name,priority,is_active,match_external_system,match_supplier_tax_id,
  match_category_code,match_keyword,match_min_amount_minor::text,
  match_max_amount_minor::text,target_funding_type,target_financial_account_id,
  version::text,created_at,updated_at,created_at::text created_at_key
  from funding_rules`;

const RULE_FILTER = `where organization_id=$1
  and ($2::boolean is null or is_active=$2)
  and ($3::text is null or id ilike $3 or name ilike $3
    or coalesce(match_external_system,'') ilike $3
    or coalesce(match_supplier_tax_id,'') ilike $3
    or coalesce(match_category_code,'') ilike $3
    or coalesce(match_keyword,'') ilike $3
    or target_funding_type ilike $3
    or coalesce(target_financial_account_id,'') ilike $3)`;

export type FundingRulesListQuery = RawListQuery & {
  isActive?: string | undefined;
};

/**
 * Keyset page of ingestion funding rules alongside organization default funding.
 * Preserves priority order `(priority asc, created_at asc, id asc)` by default (BR-READ-002).
 */
export async function listFundingRulesPage(
  pool: Pool,
  organizationId: string,
  raw: FundingRulesListQuery = {},
) {
  const query = parseListQuery(raw);
  if (query.sort !== undefined && !RULE_SORTS.includes(query.sort)) {
    throw new PagingError("VALIDATION_FAILED");
  }
  if (
    raw.isActive !== undefined &&
    raw.isActive !== "" &&
    raw.isActive !== "true" &&
    raw.isActive !== "false"
  ) {
    throw new PagingError("VALIDATION_FAILED");
  }
  const isActive =
    raw.isActive === undefined || raw.isActive === "" ? null : raw.isActive === "true";
  const params = [organizationId, isActive, likePattern(query.q)];
  const dateSort = query.sort === "date_desc" || query.sort === "date_asc";

  let sql: string;
  let queryParams: unknown[];

  if (dateSort) {
    if (
      query.cursor &&
      (query.cursor.k.length !== 1 || Number.isNaN(Date.parse(query.cursor.k[0] ?? "")))
    ) {
      throw new PagingError("CURSOR_INVALID");
    }
    const ks = keysetSql("created_at", "id", query.sort === "date_asc", 4, 5, "timestamptz");
    sql = `${RULE_SELECT} ${RULE_FILTER} and ${ks.where} order by ${ks.orderBy} limit $6`;
    queryParams = [...params, ...cursorParams(query.cursor), query.limit + 1];
  } else {
    if (
      query.cursor &&
      (query.cursor.k.length !== 2 ||
        !/^-?\d+$/.test(query.cursor.k[0] ?? "") ||
        Number.isNaN(Date.parse(query.cursor.k[1] ?? "")))
    ) {
      throw new PagingError("CURSOR_INVALID");
    }
    const asc = query.sort !== "priority_desc";
    const cmp = asc ? ">" : "<";
    const dir = asc ? "asc" : "desc";
    const whereKeyset = `($4::int is null
      or priority ${cmp} $4::int
      or (priority = $4::int and created_at ${cmp} $5::timestamptz)
      or (priority = $4::int and created_at = $5::timestamptz and id > $6::text))`;
    sql = `${RULE_SELECT} ${RULE_FILTER} and ${whereKeyset}
      order by priority ${dir}, created_at ${dir}, id asc limit $7`;
    queryParams = [
      ...params,
      query.cursor?.k[0] ?? null,
      query.cursor?.k[1] ?? null,
      query.cursor?.id ?? null,
      query.limit + 1,
    ];
  }

  const [def, rulesRes, total] = await Promise.all([
    pool.query<DefaultRow>(
      `select default_funding_type,default_financial_account_id,version::text,updated_at
         from organization_funding_defaults where organization_id=$1`,
      [organizationId],
    ),
    pool.query<RuleRow & { created_at_key: string }>(sql, queryParams),
    query.includeTotal
      ? countRows(pool, "funding_rules", RULE_FILTER, params)
      : Promise.resolve(undefined),
  ]);

  const mapped = rulesRes.rows.map((row) => ({
    ...toRuleView(row),
    created_at_key: row.created_at_key,
  }));
  const paged = paginate(mapped, {
    limit: query.limit,
    limitClamped: query.limitClamped,
    maxBytes: resolveMaxResponseBytes(process.env.API_MAX_LIST_RESPONSE_BYTES),
    ...(total === undefined ? {} : { total }),
    cursorOf: (row) =>
      dateSort
        ? { k: [row.created_at_key], id: row.id }
        : { k: [String(row.priority), row.created_at_key], id: row.id },
  });
  const rules = paged.items.map(({ created_at_key: _key, ...rule }) => rule);

  return {
    data: {
      defaultFunding: toDefaultView(def.rows[0]),
      rules,
      ...paged.page,
    },
    page: paged.page,
    meta: paged.meta,
  };
}
