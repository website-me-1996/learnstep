const maxRows = 80;
const maxCellLength = 240;

function quoteIdentifier(value) {
  return '"' + value.replace(/"/g, '""') + '"';
}

function seedTable(db, table) {
  const name = quoteIdentifier(table.name);
  db.run("CREATE TABLE " + name + " (" + table.definition + ")");
  const columns = table.columns.map(quoteIdentifier).join(", ");
  const parameters = table.columns.map(() => "?").join(", ");
  const insert = db.prepare("INSERT INTO " + name + " (" + columns + ") VALUES (" + parameters + ")");
  try {
    for (const row of table.rows) insert.run(row);
  } finally {
    insert.free();
  }
}

function execute(db, query, params) {
  const statements = db.iterateStatements(query);
  const statement = statements.next().value;
  if (!statement) throw new Error("Enter a SQL statement.");
  if (params) statement.bind(params);
  const columns = statement.getColumnNames();
  const rows = [];
  while (statement.step()) {
    if (rows.length >= maxRows) throw new Error("The practice result is limited to 80 rows.");
    rows.push(statement.get().map(value => {
      if (typeof value === "string" && value.length > maxCellLength) throw new Error("A result cell is too long.");
      return value instanceof Uint8Array ? "[binary]" : value;
    }));
  }
  if (!statements.next().done) throw new Error("Write one SQL statement for this step.");
  return { columns, rows };
}

export function runSqliteLab(SQL, { fixture, previous = [], setup, query, params, verify }) {
  const db = new SQL.Database();
  try {
    db.run("PRAGMA foreign_keys = ON; PRAGMA max_page_count = 1024;");
    for (const table of fixture.tables) seedTable(db, table);
    for (const source of previous) execute(db, source);
    if (setup) db.run(setup);
    const result = execute(db, query, params);
    return verify ? execute(db, verify) : result;
  } finally {
    db.close();
  }
}
