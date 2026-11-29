import { execFileSync } from "node:child_process";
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

export async function runSetup(env = process.env, overrides = {}) {
  console.log("=== Starting NAAI ERP Native Database Setup ===");
  const config = getConfig(env);
  const execFile = overrides.execFile || overrides.exec || execFileSync;
  const pgLib = overrides.pg || defaultPg;

  if (!validateIdentifier(config.dbRole)) {
    return { success: false, error: `Invalid database role identifier: "${config.dbRole}"` };
  }
  if (!validateIdentifier(config.dbName)) {
    return { success: false, error: `Invalid database name identifier: "${config.dbName}"` };
  }

  // 1. Detect Homebrew PostgreSQL 16
  const pgStatus = await checkPostgres(execFile);
  if (!pgStatus.installed || !pgStatus.version?.includes(" 16.")) {
    console.error("Error: Homebrew PostgreSQL 16 is not detected.");
    console.error("Detected version: " + (pgStatus.version || "None"));
    console.error("Please install it using: brew install postgresql@16");
    return { success: false, error: "PostgreSQL 16 not detected" };
  }
  console.log(`Detected: ${pgStatus.version}`);

  const pgIsReadyBin = getPgBinary("pg_isready", execFile);

  // 2. Start/check localhost 5432 without exposing secrets
  if (!pgStatus.running) {
    console.log("PostgreSQL is not running on localhost:5432. Starting via Homebrew...");
    try {
      safeExecFile(
        execFile,
        "brew",
        ["services", "start", "postgresql@16"],
        { stdio: "inherit" },
        config,
      );
    } catch {
      console.warn("Failed to run 'brew services start postgresql@16'. Continuing to check...");
    }

    // Wait and check if ready
    let ready = false;
    for (let i = 0; i < 10; i++) {
      try {
        safeExecFile(execFile, pgIsReadyBin, ["-h", "localhost", "-p", "5432"], { stdio: "pipe" });
        ready = true;
        break;
      } catch {
        void 0;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    if (!ready) {
      console.error(
        "Error: PostgreSQL on localhost:5432 is not accepting connections after starting attempt.",
      );
      return { success: false, error: "PostgreSQL not running" };
    }
  }
  console.log("PostgreSQL on localhost:5432 is running and accepting connections.");

  const psqlBin = getPgBinary("psql", execFile);

  // 3. Create role/database idempotently
  console.log("Configuring role and database idempotently...");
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
    if (roleCheck !== "1") {
      console.log(`Creating role '${config.dbRole}'...`);
      const createRoleSql = `CREATE ROLE ${config.dbRole} WITH LOGIN PASSWORD '${config.dbPassword.replace(/'/g, "''")}';`;
      safeExecFile(
        execFile,
        psqlBin,
        ["-d", "postgres"],
        { input: createRoleSql, stdio: ["pipe", "pipe", "pipe"] },
        config,
      );

      const alterRoleSql = `ALTER ROLE ${config.dbRole} CREATEDB;`;
      safeExecFile(
        execFile,
        psqlBin,
        ["-d", "postgres"],
        { input: alterRoleSql, stdio: ["pipe", "pipe", "pipe"] },
        config,
      );
    } else {
      console.log(`Role '${config.dbRole}' already exists.`);
    }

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
    if (dbCheck !== "1") {
      console.log(`Creating database '${config.dbName}'...`);
      const createDbSql = `CREATE DATABASE ${config.dbName} OWNER ${config.dbRole};`;
      safeExecFile(
        execFile,
        psqlBin,
        ["-d", "postgres"],
        { input: createDbSql, stdio: ["pipe", "pipe", "pipe"] },
        config,
      );
    } else {
      console.log(`Database '${config.dbName}' already exists.`);
    }
  } catch (err) {
    const msg = redact(err.message || String(err), config);
    console.error("Error configuring role/database using psql:", msg);
    return { success: false, error: msg };
  }

  const connStr = `postgresql://${config.dbRole}:${encodeURIComponent(config.dbPassword)}@localhost:5432/${config.dbName}`;

  // 3.5 Preflight token or existing credential before migration/seed
  if (!pgLib) {
    console.error("Error: pg module dependency not found.");
    return { success: false, error: "pg dependency missing" };
  }

  const token = config.token;
  let preflightOk = false;
  if (token) {
    preflightOk = true;
  } else {
    const preflightPool = new pgLib.Pool({ connectionString: connStr });
    try {
      const tableCheck = await preflightPool.query(
        "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'api_credentials'",
      );
      if (tableCheck.rowCount > 0) {
        const credCheck = await preflightPool.query(
          "SELECT 1 FROM api_credentials WHERE organization_id = $1 AND id = $2 AND status = 'active'",
          [config.orgId, config.credentialId],
        );
        if (credCheck.rowCount > 0) {
          preflightOk = true;
        }
      }
    } catch {
      preflightOk = false;
    } finally {
      await preflightPool.end().catch(() => {});
    }
  }

  if (!preflightOk) {
    console.error("\nError: NAAI_ERP_TOKEN is not defined in environment or .env file.");
    console.error(
      "Please set it in your .env or environment to generate the owner API credential.",
    );
    console.error("Example: export NAAI_ERP_TOKEN=some-secure-token\n");
    return { success: false, error: "Missing NAAI_ERP_TOKEN" };
  }

  // 4. Run migrations
  console.log("Running migrations...");
  try {
    safeExecFile(
      execFile,
      "pnpm",
      ["--filter", "@naai-erp/database", "db:migrate"],
      {
        env: { ...env, DATABASE_URL: connStr },
        stdio: "inherit",
      },
      config,
    );
  } catch (err) {
    const msg = redact(err.message || String(err), config);
    console.error("Migration execution failed:", msg);
    return { success: false, error: msg };
  }

  // 5. Create Organization and Actor
  console.log("Idempotently ensuring organization, actor user, and membership exist...");
  const pool = new pgLib.Pool({ connectionString: connStr });
  try {
    const legalName = env.MVP_SEED_LEGAL_NAME ?? "NAAI ERP Synthetic Demo";

    const client = await pool.connect();
    try {
      await client.query(
        "INSERT INTO organizations (id, legal_name, base_currency, timezone) VALUES ($1, $2, 'VND', 'Asia/Ho_Chi_Minh') ON CONFLICT (id) DO NOTHING",
        [config.orgId, legalName],
      );

      console.log("Idempotently ensuring actor user and organization membership exist...");
      const actorEmail = env.NAAI_ACTOR_EMAIL || `${config.actorId}@example.com`;
      const actorName = env.NAAI_ACTOR_NAME || "Local Owner";

      await client.query(
        "INSERT INTO users (id, email, display_name) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING",
        [config.actorId, actorEmail, actorName],
      );
      await client.query(
        "INSERT INTO organization_memberships (organization_id, user_id) VALUES ($1, $2) ON CONFLICT (organization_id, user_id) DO NOTHING",
        [config.orgId, config.actorId],
      );
      await client.query(
        "INSERT INTO membership_roles (organization_id, user_id, role) VALUES ($1, $2, 'owner') ON CONFLICT (organization_id, user_id, role) DO NOTHING",
        [config.orgId, config.actorId],
      );
      console.log("Actor user and organization membership configured successfully.");
    } finally {
      client.release();
    }
  } catch (err) {
    const msg = redact(err.message || String(err), config);
    console.error("Seeding failed:", msg);
    await pool.end().catch(() => {});
    return { success: false, error: msg };
  } finally {
    await pool.end().catch(() => {});
  }

  // 6. Create/update local owner API credential
  if (token) {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const client = new pgLib.Client({ connectionString: connStr });
    try {
      await client.connect();
      await client.query(
        `INSERT INTO api_credentials (organization_id, id, actor_id, token_hash, roles, status)
         VALUES ($1, $2, $3, $4, '["owner"]', 'active')
         ON CONFLICT (organization_id, id) DO UPDATE SET
           token_hash = EXCLUDED.token_hash,
           roles = EXCLUDED.roles,
           status = 'active'`,
        [config.orgId, config.credentialId, config.actorId, tokenHash],
      );
      console.log("Local owner API credential configured successfully.");
    } catch (err) {
      const msg = redact(err.message || String(err), config);
      console.error("Failed to insert API credential:", msg);
      await client.end().catch(() => {});
      return { success: false, error: msg };
    } finally {
      await client.end().catch(() => {});
    }
  } else {
    console.log("Preserving existing local owner API credential (no new NAAI_ERP_TOKEN provided).");
  }

  console.log("\nSetup completed successfully!");
  return { success: true };
}
