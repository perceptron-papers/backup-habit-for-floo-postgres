# Hosted run record

December 9, 2026 (UTC), app `perceptron-backup-habit` on Floo
(floo-org), managed Postgres 17.12, managed storage service `files`,
cron job `backup` (schedule `15 3 * * *`, declared in floo.app.toml).
The run triggered the job on demand with `floo cron run`; the
scheduled firing itself was not observed.

- Seed: 3 records written through the app (ids 1 to 3), plus a fourth
  probe row inserted by SQL with created_at
  2026-12-09T05:00:00.123456Z for the fidelity check.
- Backup job, final code: read 117 ms, upload 293 ms (two PUTs:
  dated key and backups/latest.sql), total 410 ms inside the job.
  Dump: 906 bytes for 3 rows. `floo cron run` CLI wall: 14.7 s on the
  first (cold) trigger, 3.6 to 3.8 s warm; the CLI returned only
  after the run reached status success, confirmed by `floo cron show`.
- Delete row 2: 18 ms server-side warm (1,241 ms on the first,
  cold-instance delete). Delete row 4: 23 ms.
- Restore row 2 from backups/latest.sql: download 90 ms, scratch
  load 60 ms, merge 30 ms, HTTP wall 883 ms. Restore row 4: download
  161 ms, scratch load 73 ms, merge 45 ms, wall 1,010 ms.
- Fidelity: row 4 came back with created_at
  2026-12-09 05:00:00.123456+00, verified by direct SQL read as text.
  Two design points make that exact: the dump serializes created_at
  as database text, and the restore replays the dump's own INSERT
  statements into the scratch table and merges with a pure
  INSERT ... SELECT, so no value passes through a JavaScript Date
  (millisecond precision) on the way back.
- Operator comparison: `floo db dump` on the desk machine failed
  before connecting: it runs the local pg_dump, and no PostgreSQL 17+
  client was installed. The pgserver-bundled pg_dump 16.2 then failed
  with an SSL error (built without SSL) against the server, which is
  PostgreSQL 17.12.
