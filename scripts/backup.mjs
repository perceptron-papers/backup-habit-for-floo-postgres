// Dump the records table to plain SQL and write it into storage under
// backups/dump-<timestamp>.sql and backups/latest.sql.
// Env: DATABASE_URL, plus storage env (see lib/storage.mjs).
import postgres from "postgres";
import { buildDump } from "../lib/dump.mjs";
import { putText } from "../lib/storage.mjs";

const t0 = Date.now();
const sql = postgres(process.env.DATABASE_URL, { max: 1, ...(process.env.PGSOCKET ? { host: process.env.PGSOCKET } : {}), ...(process.env.PGUSER ? { username: process.env.PGUSER } : {}) });
try {
  const rows = await sql`SELECT id, label, amount_cents, note, created_at::text AS created_at FROM records ORDER BY id`;
  const tRead = Date.now();
  const dump = buildDump(rows);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const datedKey = `backups/dump-${stamp}.sql`;
  await putText(datedKey, dump);
  await putText("backups/latest.sql", dump);
  console.log(JSON.stringify({
    event: "backup_complete", rows: rows.length,
    dump_bytes: Buffer.byteLength(dump), dated_key: datedKey,
    read_ms: tRead - t0, upload_ms: Date.now() - tRead, total_ms: Date.now() - t0,
  }));
} finally { await sql.end(); }
