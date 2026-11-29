#!/usr/bin/env node

import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getAction, getConfig, loadEnv, redact } from "./native-dev-db-core.mjs";
import { runSetup } from "./native-dev-db-setup.mjs";
import { runStatus } from "./native-dev-db-status.mjs";

export * from "./native-dev-db-core.mjs";
export * from "./native-dev-db-setup.mjs";
export * from "./native-dev-db-status.mjs";

// Helper to check if file is run directly
export function isMain() {
  if (!process.argv[1]) return false;
  try {
    const mainPath = realpathSync(process.argv[1]);
    const scriptPath = fileURLToPath(import.meta.url);
    return mainPath === scriptPath;
  } catch {
    return false;
  }
}

if (isMain()) {
  const envUrl = new URL("../.env", import.meta.url);
  loadEnv(envUrl);

  const action = getAction();
  const config = getConfig();
  if (action === "status") {
    runStatus()
      .then((res) => {
        if (!res.success) {
          process.exitCode = 1;
        }
      })
      .catch((err) => {
        console.error("Status check failed:", redact(err.message || String(err), config));
        process.exitCode = 1;
      });
  } else {
    runSetup()
      .then((res) => {
        if (!res.success) {
          process.exitCode = 1;
        }
      })
      .catch((err) => {
        console.error("Setup failed:", redact(err.message || String(err), config));
        process.exitCode = 1;
      });
  }
}
