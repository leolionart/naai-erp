import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  validateIdentifier,
  redact,
  safeExecFile,
  getPgBinary,
  checkPostgres,
  getConfig,
} from "./native-dev-db-core.mjs";
import { defaultPg } from "./native-dev-db-pg.mjs";

export async function runStatus(env = process.env, overrides = {}) {
  console.log("=== NAAI ERP Database Status ===");
  const config = getConfig(env);
  const execFile = overrides.execFile || overrides.exec || execFileSync;
  const pgLib = overrides.pg || defaultPg;

  if (!validateIdentifier(config.dbRole)) {
    return { success: false, error: `Invalid database role identifier: "${config.dbRole}"` };
  }
  if (!validateIdentifier(config.dbName)) {
    return { success: false, error: `Invalid database name identifier: "${config.dbName}"` };
  }

  // 1. Check PostgreSQL Installation & Running Status
  const pgStatus = await checkPostgres(execFile);
  console.log(`PostgreSQL 16 Installed: ${pgStatus.installed ? "Yes" : "No"}`);
  if (pgStatus.installed) {
    console.log(`PostgreSQL Version:     ${pgStatus.version}`);
  }
  console.log(`PostgreSQL Running:     ${pgStatus.running ? "Yes" : "No"}`);

  if (!pgStatus.running) {
    console.log(
      "Status: PostgreSQL is offline. Run 'pnpm db:native-setup' to start and configure.",
    );
    return { success: false, error: "PostgreSQL is offline" };
  }

  const psqlBin = getPgBinary("psql", execFile);

  // 2. Check Database & Role
  let roleExists = false;
  let dbExists = false;
  try {
    const roleSql = `SELECT 1 FROM pg_roles WHERE rolname='${config.dbRole.replace(/'/g, "''")}';`;
    const roleCheck = safeExecFile(
      execFile,
      psqlBin,
      ["-d", "postgres", "-tA", "-c", roleSql],
      { stdio: ["pipe", "pipe", "pipe"] },
      config,
    )
      .toString()
      .trim();
    roleExists = roleCheck === "1";

    const dbSql = `SELECT 1 FROM pg_database WHERE datname='${config.dbName.replace(/'/g, "''")}';`;
    const dbCheck = safeExecFile(
      execFile,
      psqlBin,
      ["-d", "postgres", "-tA", "-c", dbSql],
      { stdio: ["pipe", "pipe", "pipe"] },
      config,
    )
      .toString()
      .trim();
    dbExists = dbCheck === "1";
  } catch (err) {
    const msg = redact(err.message || String(err), config);
    console.error("Error checking database and role:", msg);
    return { success: false, error: `Database/role check failed: ${msg}` };
  }

  console.log(`Role '${config.dbRole}' Exists:   ${roleExists ? "Yes" : "No"}`);
  console.log(`DB '${config.dbName}' Exists:     ${dbExists ? "Yes" : "No"}`);

  if (!roleExists) {
    return { success: false, error: `Role '${config.dbRole}' does not exist` };
  }
  if (!dbExists) {
    return { success: false, error: `Database '${config.dbName}' does not exist` };
  }

  // 3. Check Migrations
  const connStr = `postgresql://${config.dbRole}:${encodeURIComponent(config.dbPassword)}@localhost:5432/${config.dbName}`;
  let appliedMigrationCount = 0;
  let diskMigrationCount = 0;

  try {
    const migrationDir = overrides.migrationDir || new URL("../db/migrations", import.meta.url);
    const files = readdirSync(migrationDir);
    diskMigrationCount = files.filter((f) => /^\d{4}_.*\.sql$/.test(f)).length;
  } catch {
    void 0;
  }

  if (!pgLib) {
    console.log(`Database Connection:    Failed (pg dependency missing)`);
    return { success: false, error: "pg dependency missing" };
  }

  let pool;
  try {
    pool = new pgLib.Pool({ connectionString: connStr });
    const res = await pool.query("SELECT COUNT(*) as count FROM drizzle.__drizzle_migrations");
    appliedMigrationCount = parseInt(res.rows[0].count, 10);
  } catch (err) {
    const msg = redact(err.message || String(err), config);
    console.log(`Database Connection:    Failed (${msg})`);
    return { success: false, error: `Database connection failed: ${msg}` };
  } finally {
    if (pool) {
      await pool.end().catch(() => {});
    }
  }

  console.log(`Database Connection:    Ok`);
  console.log(`Migrations on Disk:     ${diskMigrationCount}`);
  console.log(`Migrations Applied:     ${appliedMigrationCount}`);
  const migrationsMatch = diskMigrationCount === appliedMigrationCount;
  console.log(`Migrations Healthy:     ${migrationsMatch ? "Yes" : "No"}`);

  if (!migrationsMatch) {
    return { success: false, error: "Migration count mismatch" };
  }

  // 4. Check API credential
  let credentialOk = false;
  let credentialExists = false;
  const token = config.token;

  const client = new pgLib.Client({ connectionString: connStr });
  try {
    await client.connect();

    // Check actor user, membership and owner role
    const userCheck = await client.query("SELECT 1 FROM users WHERE id = $1", [config.actorId]);
    const membershipCheck = await client.query(
      "SELECT 1 FROM organization_memberships WHERE organization_id = $1 AND user_id = $2",
      [config.orgId, config.actorId],
    );
    const roleCheck = await client.query(
      "SELECT 1 FROM membership_roles WHERE organization_id = $1 AND user_id = $2 AND role = 'owner'",
      [config.orgId, config.actorId],
    );
    const actorOk =
      userCheck.rowCount > 0 && membershipCheck.rowCount > 0 && roleCheck.rowCount > 0;
    console.log(`Actor User & Membership:   ${actorOk ? "Ok" : "Failed"}`);
    if (!actorOk) {
      await client.end().catch(() => {});
      return { success: false, error: "Actor user or membership setup is incomplete" };
    }

    const tableCheck = await client.query(
      "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'api_credentials'",
    );
    if (tableCheck.rowCount > 0) {
      const resExist = await client.query(
        "SELECT token_hash FROM api_credentials WHERE organization_id = $1 AND id = $2 AND status = 'active'",
        [config.orgId, config.credentialId],
      );
      if (resExist.rowCount > 0) {
        credentialExists = true;
        if (token) {
          const tokenHash = createHash("sha256").update(token).digest("hex");
          if (resExist.rows[0].token_hash === tokenHash) {
            credentialOk = true;
          }
        }
      }
    }
  } catch (err) {
    const msg = redact(err.message || String(err), config);
    console.error("Error checking credentials:", msg);
    return { success: false, error: `Credentials check failed: ${msg}` };
  } finally {
    await client.end().catch(() => {});
  }

  if (token) {
    console.log(
      `Owner API Credential:   ${credentialOk ? "Active (token matches)" : credentialExists ? "Active (token mismatch)" : "Not Found"}`,
    );
    if (!credentialOk) {
      return {
        success: false,
        error: credentialExists ? "Credential token mismatch" : "Owner API credential not found",
      };
    }
  } else {
    console.log(
      `Owner API Credential:   ${credentialExists ? "Active (token not provided in env)" : "Not Found"}`,
    );
    if (!credentialExists) {
      return { success: false, error: "Owner API credential not found" };
    }
  }

  return { success: true };
}

// Entrypoint execution check
