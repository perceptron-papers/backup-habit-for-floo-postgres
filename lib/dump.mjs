// Dump and restore-row logic for the records table.
// The dump format is plain SQL: one CREATE TABLE IF NOT EXISTS plus one
// INSERT per row, values inlined with standard SQL literal escaping.
// Deterministic: rows are emitted in id order, no timestamps inside the
// dump body except each row's own created_at value.

export function sqlLiteral(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  if (v instanceof Date) return `'${v.toISOString()}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

export function buildDump(rows) {
  const lines = [];
  lines.push("-- perceptron-backup-habit dump of table records");
  lines.push("CREATE TABLE IF NOT EXISTS records (");
  lines.push("  id integer PRIMARY KEY,");
  lines.push("  label text NOT NULL,");
  lines.push("  amount_cents integer NOT NULL,");
  lines.push("  note text NOT NULL,");
  lines.push("  created_at timestamptz NOT NULL");
  lines.push(");");
  for (const r of rows) {
    lines.push(
      "INSERT INTO records (id, label, amount_cents, note, created_at) VALUES (" +
        [r.id, r.label, r.amount_cents, r.note, r.created_at].map(sqlLiteral).join(", ") +
        ") ON CONFLICT (id) DO NOTHING;"
    );
  }
  if (rows.length) {
    const maxId = Math.max(...rows.map((r) => r.id));
    lines.push(`SELECT setval('records_id_seq', ${maxId}, true);`);
  }
  return lines.join("\n") + "\n";
}

// Parse the INSERT lines for one table out of a dump produced by
// buildDump. Returns row objects. Deliberately small: the dump format
// above is the contract.
export function parseDumpRows(dumpText) {
  const rows = [];
  const re = /^INSERT INTO records \(id, label, amount_cents, note, created_at\) VALUES \((.*)\) ON CONFLICT \(id\) DO NOTHING;$/gm;
  let m;
  while ((m = re.exec(dumpText)) !== null) {
    const parts = splitValues(m[1]);
    rows.push({
      id: Number(parts[0]),
      label: unquote(parts[1]),
      amount_cents: Number(parts[2]),
      note: unquote(parts[3]),
      created_at: unquote(parts[4]),
    });
  }
  return rows;
}

function splitValues(s) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) {
      cur += c;
      if (c === "'") {
        if (s[i + 1] === "'") { cur += "'"; i++; }
        else inQ = false;
      }
    } else if (c === "'") { inQ = true; cur += c; }
    else if (c === "," ) { out.push(cur.trim()); cur = ""; }
    else cur += c;
  }
  if (cur.trim() !== "") out.push(cur.trim());
  return out;
}

function unquote(s) {
  if (s === "NULL") return null;
  if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
  return s;
}
