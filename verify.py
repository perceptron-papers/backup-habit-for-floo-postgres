"""Local verification harness.

Real PostgreSQL from the binaries bundled with the pgserver package,
run as the unprivileged pgserver user on a local TCP port (PostgreSQL
refuses to run as root); a local directory stands in for object storage.
Seeds three rows, runs the Node backup script, deletes row 2, runs the
Node restore script, and asserts the row returns identical.
No accounts, no tokens.
"""
import json, os, socket, subprocess, tempfile
from pathlib import Path
import pgserver
import psycopg

BIN = Path(pgserver.__file__).parent / "pginstall" / "bin"

def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p

def as_pgserver(cmd):
    return subprocess.run(["su", "pgserver", "-c", cmd], capture_output=True, text=True)

def main():
    pgdata = Path(tempfile.mkdtemp(prefix="backup-habit-pg-"))
    store = tempfile.mkdtemp(prefix="backup-habit-store-")
    srv = pgserver.PostgresServer(pgdata)
    uri = srv.get_uri().replace("postgres:@", "postgres")
    socket_dir = uri.split("host=")[1]
    try:
        env = {**os.environ, "DATABASE_URL": "postgresql://postgres@localhost/postgres", "PGSOCKET": socket_dir, "PGUSER": "postgres", "STORAGE_LOCAL_DIR": store}
        def run_node(script, args):
            p = subprocess.run(["node", script, *args], env=env, capture_output=True, text=True)
            if p.returncode != 0:
                raise SystemExit(f"{script} failed: {p.stderr.strip()}")
            return json.loads(p.stdout.strip().splitlines()[-1])
        with psycopg.connect(uri, user="postgres", autocommit=True) as conn:
            conn.execute("CREATE TABLE records (id serial PRIMARY KEY, label text NOT NULL, amount_cents integer NOT NULL, note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())")
            conn.execute("INSERT INTO records (label, amount_cents, note) VALUES ('Ledger entry alpha', 12500, 'test row one'), ('Ledger entry bravo', 4800, 'test row two, deleted and restored'), ('Ledger entry charlie', 999, 'test row three')")
            before = conn.execute("SELECT id, label, amount_cents, note, created_at FROM records WHERE id = 2").fetchone()
            backup = run_node("scripts/backup.mjs", [])
            assert backup["rows"] == 3, backup
            conn.execute("DELETE FROM records WHERE id = 2")
            assert conn.execute("SELECT COUNT(*) FROM records WHERE id = 2").fetchone()[0] == 0
            restore = run_node("scripts/restore_row.mjs", ["backups/latest.sql", "2"])
            after = conn.execute("SELECT id, label, amount_cents, note, created_at FROM records WHERE id = 2").fetchone()
            assert after is not None, "row not restored"
            assert after == before, f"restored row differs: {after} vs {before}"
            assert conn.execute("SELECT COUNT(*) FROM records").fetchone()[0] == 3
        print(json.dumps({"ok": True, "backup": backup, "restore": restore}, indent=2, default=str))
        print("VERIFY PASSED: backup, delete, and single-row restore all confirmed")
    finally:
        srv.cleanup()

if __name__ == "__main__":
    main()
