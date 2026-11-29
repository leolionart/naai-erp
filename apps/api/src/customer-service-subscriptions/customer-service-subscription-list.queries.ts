import type { Pool } from "pg";
import { PagingError, parseListQuery } from "@naai-erp/contracts";
import {
  countRows,
  cursorParams,
  keysetSql,
  likePattern,
  parseDatedList,
  toListResponse,
} from "../common/dated-list.js";

const PLAN_SORTS = ["name_asc", "name_desc", "date_desc", "date_asc"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const PLAN_FILTER = `where organization_id=$1
  and ($2::boolean is null or active=$2)
  and ($3::text is null or service_line_code=$3)
  and ($4::text is null or id ilike $4 or code ilike $4 or name ilike $4 or service_line_code ilike $4)`;

const SUB_FILTER = `where organization_id=$1
  and ($2::text is null or customer_party_id=$2)
  and ($3::text is null or service_plan_id=$3)
  and ($4::text is null or project_id=$4)
  and ($5::text is null or lifecycle::text=$5)
  and ($6::date is null or (starts_on<=$6::date and (ends_on is null or ends_on>=$6::date) and lifecycle in ('active','paused')))
  and ($7::text is null or id ilike $7 or customer_party_id ilike $7 or service_plan_id ilike $7 or coalesce(project_id,'') ilike $7 or coalesce(lifecycle_reason,'') ilike $7)`;

type RowWithId = Record<string, unknown> & { id: string };

/** Keyset page of service plans ordered by (name, id) by default, preserving catalog order (BR-READ-002). */
export async function listServicePlansPage(
  pool: Pool,
  planSql: string,
  organizationId: string,
  f: Record<string, string | undefined>,
  mapPlan: (row: Record<string, unknown>) => Record<string, unknown>,
) {
  const query = parseListQuery(f);
  if (query.sort !== undefined && !PLAN_SORTS.includes(query.sort)) {
    throw new PagingError("VALIDATION_FAILED");
  }
  if (f.active !== undefined && f.active !== "" && f.active !== "true" && f.active !== "false") {
    throw new PagingError("VALIDATION_FAILED");
  }
  const active = f.active === undefined || f.active === "" ? null : f.active === "true";
  const params = [organizationId, active, f.serviceLineCode || null, likePattern(query.q)];
  const dateSort = query.sort === "date_desc" || query.sort === "date_asc";

  if (query.cursor) {
    if (query.cursor.k.length !== 1) throw new PagingError("CURSOR_INVALID");
    if (dateSort && Number.isNaN(Date.parse(query.cursor.k[0] ?? ""))) {
      throw new PagingError("CURSOR_INVALID");
    }
  }

  let whereKeyset: string;
  let orderBy: string;
  if (dateSort) {
    const ks = keysetSql("created_at", "id", query.sort === "date_asc", 5, 6, "timestamptz");
    whereKeyset = ks.where;
    orderBy = ks.orderBy;
  } else {
    const asc = query.sort !== "name_desc";
    const cmp = asc ? ">" : "<";
    whereKeyset = `($5::text is null or name ${cmp} $5::text or (name = $5::text and id > $6::text))`;
    orderBy = `name ${asc ? "asc" : "desc"}, id asc`;
  }

  const selectSql = planSql.replace(
    " from service_plans",
    ", created_at::text created_at_key from service_plans",
  );
  const result = await pool.query<RowWithId & { name: string; created_at_key: string }>(
    `${selectSql} ${PLAN_FILTER} and ${whereKeyset} order by ${orderBy} limit $7`,
    [...params, ...cursorParams(query.cursor), query.limit + 1],
  );
  const total = query.includeTotal
    ? await countRows(pool, "service_plans", PLAN_FILTER, params)
    : undefined;
  const shaped = result.rows.map(({ created_at_key, ...row }) => ({
    ...(mapPlan(row) as RowWithId & { name: string }),
    created_at_key,
  }));
  return toListResponse(
    shaped,
    query,
    (row) => (dateSort ? row.created_at_key : String(row.name)),
    {
      ...(total === undefined ? {} : { total }),
      mapItem: ({ created_at_key: _key, ...item }) => item,
    },
  );
}

/** Keyset page of customer service subscriptions ordered by (starts_on desc, id) by default (BR-READ-002). */
export async function listCustomerSubscriptionsPage(
  pool: Pool,
  subSql: string,
  organizationId: string,
  f: Record<string, string | undefined>,
  mapSub: (row: Record<string, unknown>) => Record<string, unknown>,
) {
  const { query, ascending, search } = parseDatedList(f);
  if (f.activeOn && !DATE.test(f.activeOn)) throw new PagingError("VALIDATION_FAILED");
  if (query.cursor && (query.cursor.k.length !== 1 || !DATE.test(query.cursor.k[0] ?? ""))) {
    throw new PagingError("CURSOR_INVALID");
  }
  const params = [
    organizationId,
    f.customerPartyId || f.customerId || null,
    f.servicePlanId || null,
    f.projectId || null,
    f.lifecycle || null,
    f.activeOn || null,
    search,
  ];
  const keyset = keysetSql("starts_on", "id", ascending, 8, 9);
  const result = await pool.query<RowWithId & { startsOn: string }>(
    `${subSql} ${SUB_FILTER} and ${keyset.where} order by ${keyset.orderBy} limit $10`,
    [...params, ...cursorParams(query.cursor), query.limit + 1],
  );
  const total = query.includeTotal
    ? await countRows(pool, "customer_service_subscriptions", SUB_FILTER, params)
    : undefined;
  const shaped = result.rows.map((row) => mapSub(row) as RowWithId & { startsOn: string });
  return toListResponse(shaped, query, (row) => row.startsOn, total === undefined ? {} : { total });
}
