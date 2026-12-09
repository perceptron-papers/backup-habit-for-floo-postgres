import postgres from "postgres";
const sql = postgres(process.env.DATABASE_URL, { max: 1, ...(process.env.PGSOCKET ? { host: process.env.PGSOCKET } : {}), ...(process.env.PGUSER ? { username: process.env.PGUSER } : {}) });
try {
  await sql`CREATE TABLE IF NOT EXISTS records (id serial PRIMARY KEY, label text NOT NULL, amount_cents integer NOT NULL, note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`;
  console.log("migrate: records table ready");
} finally { await sql.end(); }
