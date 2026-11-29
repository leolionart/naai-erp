import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

// Never silently load secrets from .env
export function loadEnv(envPath, envObj = process.env) {
  if (existsSync(envPath)) {
    console.log(`Loading environment variables from .env file: ${envPath.pathname || envPath}`);
    const envContent = readFileSync(envPath, "utf-8");
    const loadedKeys = [];
    for (const line of envContent.split("\n")) {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const key = match[1];
        let val = match[2] || "";
        if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
        else if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
        if (envObj[key] === undefined) {
          envObj[key] = val;
          loadedKeys.push(key);
        }
      }
    }
    if (loadedKeys.length > 0) {
      console.log(`Loaded keys from .env: ${loadedKeys.join(", ")}`);
    }
  }
}

export function validateIdentifier(name) {
  if (typeof name !== "string") return false;
  return /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(name);
}

export function redact(str, config = {}) {
  if (typeof str !== "string") return str;
  let redacted = str;

  // 1. Redact connection strings: postgresql://username:password@host:port/database
  redacted = redacted.replace(/:[^:@\s]+@/g, ":[REDACTED]@");

  // 2. Redact exact password
  if (config.dbPassword && config.dbPassword.length > 0) {
    const escaped = config.dbPassword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    redacted = redacted.replace(new RegExp(escaped, "g"), "[REDACTED]");

    const encoded = encodeURIComponent(config.dbPassword).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (encoded !== escaped) {
      redacted = redacted.replace(new RegExp(encoded, "g"), "[REDACTED]");
    }
  }

  // 3. Redact exact token
  if (config.token && config.token.length > 0) {
    const escaped = config.token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    redacted = redacted.replace(new RegExp(escaped, "g"), "[REDACTED]");

    const encoded = encodeURIComponent(config.token).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (encoded !== escaped) {
      redacted = redacted.replace(new RegExp(encoded, "g"), "[REDACTED]");
    }
  }

  return redacted;
}

export function safeExecFile(execFile, file, args, options = {}, config = {}) {
  try {
    return execFile(file, args, options);
  } catch (err) {
    const redactedMsg = redact(err.message || String(err), config);
    const newErr = new Error(redactedMsg);
    if (err.stack) {
      newErr.stack = redact(err.stack, config);
    }
    if (err.stdout) {
      newErr.stdout = typeof err.stdout === "string" ? redact(err.stdout, config) : err.stdout;
    }
    if (err.stderr) {
      newErr.stderr = typeof err.stderr === "string" ? redact(err.stderr, config) : err.stderr;
    }
    throw newErr;
  }
}

export function getPgConfigPath(execFile = execFileSync) {
  try {
    const path = safeExecFile(execFile, "which", ["pg_config"], { stdio: "pipe" })
      .toString()
      .trim();
    if (path) return path;
  } catch {
    void 0;
  }

  const appleSiliconPath = "/opt/homebrew/opt/postgresql@16/bin/pg_config";
  if (existsSync(appleSiliconPath)) return appleSiliconPath;

  const intelPath = "/usr/local/opt/postgresql@16/bin/pg_config";
  if (existsSync(intelPath)) return intelPath;

  return null;
}

export function getPgBinary(name, execFile = execFileSync) {
  const pgConfig = getPgConfigPath(execFile);
  if (pgConfig) {
    const binDir = pgConfig.substring(0, pgConfig.lastIndexOf("/"));
    const path = `${binDir}/${name}`;
    if (existsSync(path)) return path;
  }
  return name;
}

export async function checkPostgres(execFile = execFileSync) {
  const pgConfig = getPgConfigPath(execFile);
  const pgIsReadyBin = getPgBinary("pg_isready", execFile);

  if (!pgConfig) {
    return { installed: false, running: false, version: null };
  }
  let version = null;
  try {
    version = safeExecFile(execFile, pgConfig, ["--version"]).toString().trim();
  } catch {
    void 0;
  }

  let running = false;
  try {
    safeExecFile(execFile, pgIsReadyBin, ["-h", "localhost", "-p", "5432"], { stdio: "pipe" });
    running = true;
  } catch {
    void 0;
  }

  return { installed: true, running, version };
}

export function getConfig(env = process.env) {
  return {
    dbRole: env.NAAI_DB_ROLE || "naai_erp",
    dbPassword: env.NAAI_DB_PASSWORD || "naai_erp",
    dbName: env.NAAI_DB_NAME || "naai_erp",
    orgId: env.NAAI_ORG_ID || "naai",
    credentialId: env.NAAI_CREDENTIAL_ID || "local-owner-cred-id",
    actorId: env.NAAI_ACTOR_ID || "local-owner-actor",
    token: env.NAAI_ERP_TOKEN,
  };
}

export function getAction(argv = process.argv) {
  return argv[2] === "status" ? "status" : "setup";
}
