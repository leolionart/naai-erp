import { readFile } from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import process from "node:process";

const envFile = new URL("../../apps/web/.env.local", import.meta.url);

async function localEnv() {
  try {
    return Object.fromEntries(
      (await readFile(envFile, "utf8"))
        .split(/\r?\n/)
        .filter((line) => line && !line.startsWith("#") && line.includes("="))
        .map((line) => {
          const index = line.indexOf("=");
          return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, "")];
        }),
    );
  } catch {
    return {};
  }
}

export async function initDemoContext() {
  const args = new Set(process.argv.slice(2));
  const verifyOnly = args.has("--verify");
  const fileEnv = await localEnv();
  const baseUrl = (
    process.env.NAAI_ERP_BASE_URL ??
    fileEnv.NEXT_PUBLIC_API_URL ??
    "http://localhost:3001"
  ).replace(/\/$/, "");
  const organizationId =
    process.env.NAAI_ERP_ORGANIZATION ?? fileEnv.NEXT_PUBLIC_ORGANIZATION_ID ?? "naai";
  const makerToken = process.env.NAAI_ERP_TOKEN ?? fileEnv.NEXT_PUBLIC_API_TOKEN;
  let checkerToken = process.env.NAAI_ERP_CHECKER_TOKEN;
  if (!makerToken) throw new Error("NAAI_ERP_TOKEN or NEXT_PUBLIC_API_TOKEN is required");

  async function bootstrapLocalChecker() {
    if (checkerToken && !args.has("--bootstrap-checker")) return;
    const databaseUrl =
      process.env.DATABASE_URL ?? "postgresql://naai_erp:naai_erp@localhost:5432/naai_erp";
    const apiRequire = createRequire(new URL("../../apps/api/package.json", import.meta.url));
    const pg = apiRequire("pg");
    const pool = new pg.Pool({ connectionString: databaseUrl });
    const client = await pool.connect();
    checkerToken = randomBytes(32).toString("base64url");
    try {
      await client.query("begin");
      await client.query(
        `insert into users(id,email,display_name) values($1,$2,$3)
         on conflict(id) do update set display_name=excluded.display_name`,
        ["local-demo-checker", "local-demo-checker@example.invalid", "Local Demo Checker"],
      );
      await client.query(
        `insert into organization_memberships(organization_id,user_id) values($1,$2)
         on conflict do nothing`,
        [organizationId, "local-demo-checker"],
      );
      for (const role of ["approver", "accountant"]) {
        await client.query(
          `insert into membership_roles(organization_id,user_id,role) values($1,$2,$3)
           on conflict do nothing`,
          [organizationId, "local-demo-checker", role],
        );
      }
      await client.query(
        `insert into api_credentials(organization_id,id,actor_id,token_hash,roles,status)
         values($1,$2,$3,$4,$5,'active')
         on conflict(organization_id,id) do update set actor_id=excluded.actor_id,
           token_hash=excluded.token_hash,roles=excluded.roles,status='active'`,
        [
          organizationId,
          "local-demo-checker-credential",
          "local-demo-checker",
          createHash("sha256").update(checkerToken).digest("hex"),
          JSON.stringify(["approver", "accountant"]),
        ],
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
      await pool.end();
    }
  }

  if (!verifyOnly) await bootstrapLocalChecker();

  const api = `${baseUrl}/api/v1/organizations/${encodeURIComponent(organizationId)}`;
  const results = [];
  const note = (stage, detail) => {
    results.push({ stage, detail });
    process.stdout.write(`${stage}: ${detail}\n`);
  };

  async function request(path, { method = "GET", body, token = makerToken, key } = {}) {
    const response = await fetch(path.startsWith("http") ? path : `${api}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body ? { "content-type": "application/json" } : {}),
        ...(key ? { "idempotency-key": `demo-v1:${key}` } : {}),
        "x-correlation-id": "naai-local-demo-v1",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("json")
      ? await response.json()
      : await response.arrayBuffer();
    if (!response.ok) {
      const error = new Error(`${method} ${path} -> ${response.status}`);
      error.payload = payload;
      throw error;
    }
    return payload;
  }

  async function createMaster(resource, data, key) {
    return request(`/master-data/${resource}`, {
      method: "POST",
      body: { data },
      key: `master:${key}`,
    });
  }

  async function getOrNull(path) {
    try {
      return await request(path);
    } catch (error) {
      if (String(error.message).endsWith("-> 404")) return null;
      throw error;
    }
  }

  async function ensureAction(resourcePath, id, action, allowedStates, token = makerToken) {
    const current = await request(`${resourcePath}/${id}`);
    const state = current.data?.state ?? current.data?.resource?.state;
    if (!allowedStates.includes(state)) return current;
    return request(`${resourcePath}/${id}/${action}`, {
      method: "POST",
      body: { reason: `NAAI local demo: ${action}` },
      token,
      key: `${id}:${action}`,
    });
  }

  async function ensureVersionedAction(resource, id, action, allowedStates, token = makerToken) {
    const current = await request(`/${resource}/${id}`);
    const item = current.data?.resource ?? current.data;
    if (!allowedStates.includes(item.state)) return current;
    return request(`/${resource}/${id}/${action}`, {
      method: "POST",
      body: {
        schemaVersion: 1,
        expectedResourceVersion: String(item.resourceVersion),
        reason: `NAAI local demo: ${action}`,
      },
      token,
      key: `${id}:${action}`,
    });
  }

  return {
    verifyOnly,
    baseUrl,
    organizationId,
    makerToken,
    checkerToken,
    year: 2026,
    startsOn: "2026-01-01",
    endsOn: "2026-12-31",
    asOfInstant: "2026-12-31T16:59:59.000Z",
    results,
    note,
    request,
    createMaster,
    getOrNull,
    ensureAction,
    ensureVersionedAction,
  };
}
