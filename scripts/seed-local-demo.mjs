import process from "node:process";
import { seedBanking } from "./seed-local-demo/banking.mjs";
import { seedDocuments } from "./seed-local-demo/commercial.mjs";
import { seedExpense } from "./seed-local-demo/expenses.mjs";
import { seedJournals } from "./seed-local-demo/journals.mjs";
import { seedMasterData, seedPolicies } from "./seed-local-demo/master-data.mjs";
import { initDemoContext } from "./seed-local-demo/organization.mjs";
import { seedProjectEconomics } from "./seed-local-demo/project-economics.mjs";
import {
  seedPlanning,
  seedSnapshotAndExports,
  verifyDemoProjectCosts,
  verifyDemoRunway,
  verifyReports,
} from "./seed-local-demo/reporting.mjs";

const ctx = await initDemoContext();
const { organizationId, baseUrl, verifyOnly, results, note } = ctx;

if (!verifyOnly) {
  await seedMasterData(ctx);
  await seedPolicies(ctx);
  await seedProjectEconomics(ctx);
  await seedJournals(ctx);
  await seedDocuments(ctx);
  await seedExpense(ctx);
  await seedBanking(ctx);
  try {
    await seedPlanning(ctx);
  } catch (error) {
    note(
      "planning",
      `not available in current runtime: ${error.payload?.error?.code ?? error.message}`,
    );
  }
}

const verification = await verifyReports(ctx);
await verifyDemoProjectCosts(ctx);
await verifyDemoRunway(ctx);
let exportResult = null;
if (!verifyOnly) exportResult = await seedSnapshotAndExports(ctx);
const failedReports = verification.filter((item) => !item.ok);
process.stdout.write(
  `${JSON.stringify({ organizationId, baseUrl, verifyOnly, failedReports, exportResult, stages: results }, null, 2)}\n`,
);
if (failedReports.length) process.exitCode = 1;
