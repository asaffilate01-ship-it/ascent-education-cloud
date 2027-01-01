import {configuredCatalogues} from './microsoft.mjs';
// Separate opt-in worker. The host supplies pg and a dedicated database role.
import { link } from "./link.mjs";
import { nativeStore } from "./native.mjs";
import { setTimeout as delay } from "node:timers/promises";
process.umask(0o077);
const e = process.env;
if (
  e.EDU_NATIVE_ENABLED !== "true" ||
  e.EDU_LINK_ENABLED !== "true" ||
  !e.PGHOST ||
  !e.PGUSER ||
  !e.PGDATABASE ||
  !e.PGSSLROOTCERT
)
  throw Error("Missing private binding");
const { Client } = await import("pg");
const { readFileSync } = await import("node:fs");
const db = new Client({
  ssl: { rejectUnauthorized: true, ca: readFileSync(e.PGSSLROOTCERT) },
  connectionTimeoutMillis: 10000,
  statement_timeout: 15000,
});
const worker = link({
  microsoftCatalogues: configuredCatalogues(e),
  org: e.EDU_ORG,
  tenant: e.EDU_TENANT,
  key: e.EDU_LINK_KEY,
  origin: e.EDU_LINK_ORIGIN,
  path: e.EDU_LINK_DB,
  expires: e.EDU_LINK_EXPIRES,
  subjects: JSON.parse(e.EDU_SUBJECTS || "[]"),
  reviewers: JSON.parse(e.EDU_REVIEWERS || "[]"),
});
try {
  await db.connect();
  const install = process.argv.includes("--install");
  const store = await nativeStore(db, worker, { install });
  if (!install)
    do {
      const transport = await worker.cycle(20);
      const database = await store.sync({ importDrafts: transport.drained });
      console.log(JSON.stringify({ database, transport }));
      if (!process.argv.includes("--watch")) {
        if (!transport.drained || database.held || transport.held || transport.failures)
          process.exitCode = 1;
        break;
      }
      await delay(300000);
    } while (true);
} catch {
  console.error(
    "Private education sync stopped. Check binding, permissions and storage.",
  );
  process.exitCode = 1;
} finally {
  worker.close();
  await db.end();
}
