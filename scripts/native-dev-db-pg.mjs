import { createRequire } from "node:module";

const requireDb = createRequire(new URL("../packages/database/package.json", import.meta.url));
export let defaultPg;
try {
  defaultPg = requireDb("pg");
} catch {
  // Ignored for environments where pg is not installed or when mock is passed
}
