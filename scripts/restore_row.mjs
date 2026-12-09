// Restore one row from a dump held in storage.
// Usage: node scripts/restore_row.mjs <dump-key> <row-id>
// Steps: download dump, load it into scratch table records_scratch,
// read the row out, insert it back into records with its original id,
// drop the scratch table. Prints per-step timings.
import postgres from "postgres";
import { parseDumpRows } from "../lib/dump.mjs";
import { getText } from "../lib/storage.mjs";

const [key, idArg] = process.argv.slice(2);
if (!key || !idArg) { console.error("usage: restore_row.mjs <dump-key> <row-id>"); process.exit(2); }
const id = Number(idArg);
const sql = postgres(process.env.DATABASE_URL, { max: 1, ...(process.env.PGSOCKET ? { host: process.env.PGSOCKET } : {}), ...(process.env.PGUSER ? { username: process.env.PGUSER } : {}) });
try {
  let t = Date.now();
  const got = await getText(key);
  const download_ms = Date.now() - t;
  const rows = parseDumpRows(got.body);
  t = Date.now();
  await sql`DROP TABLE IF EXISTS records_scratch`;
  await sql`CREATE TABLE records_scratch (id integer PRIMARY KEY, label text NOT NULL, amount_cents integer NOT NULL, note text NOT NULL, created_at timestamptz NOT NULL)`;
  // Replay the dump's own INSERT statements against the scratch table.
  // The server parses the literals, so no value passes through a JS
  // Date (which would truncate timestamptz to milliseconds).
  for (const line of got.body.split("\n")) {
    if (line.startsWith("INSERT INTO records ")) {
      await sql.unsafe(line.replace("INSERT INTO records ", "INSERT INTO records_scratch "));
    }
  }
  const scratch_load_ms = Date.now() - t;
  t = Date.now();
  const [found] = await sql`SELECT id FROM records_scratch WHERE id = ${id}`;
  if (!found) { console.error(`row ${id} not in dump`); process.exit(1); }
  const [restored] = await sql`INSERT INTO records (id, label, amount_cents, note, created_at) SELECT id, label, amount_cents, note, created_at FROM records_scratch WHERE id = ${id} ON CONFLICT (id) DO NOTHING RETURNING id, label, amount_cents, note, created_at::text AS created_at`;
  await sql`SELECT setval('records_id_seq', (SELECT MAX(id) FROM records), true)`;
  await sql`DROP TABLE IF EXISTS records_scratch`;
  console.log(JSON.stringify({ restored, steps: { download_ms, scratch_load_ms, merge_ms: Date.now() - t }, dump_rows: rows.length }));
} finally { await sql.end(); }
