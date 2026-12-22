export interface SqliteTableFixture {
  name: string;
  columns: string[];
  definition: string;
  rows: (string | number | null | Uint8Array)[][];
}

export interface SqliteLabRequest {
  fixture: { tables: SqliteTableFixture[] };
  previous?: string[];
  setup?: string;
  query: string;
  params?: Record<string, string | number | null | Uint8Array> | (string | number | null | Uint8Array)[];
  verify?: string;
}

export interface SqliteStatement {
  bind(params?: SqliteLabRequest["params"]): void;
  getColumnNames(): string[];
  step(): boolean;
  get(): (string | number | null | Uint8Array)[];
  free(): void;
}

export interface SqliteDatabase {
  run(sql: string): void;
  prepare(sql: string): SqliteStatement;
  iterateStatements(sql: string): Iterator<SqliteStatement>;
  close(): void;
}

export interface SqliteStatic {
  Database: new () => SqliteDatabase;
}

export interface SqliteLabResult {
  columns: string[];
  rows: (string | number | null)[][];
}

const maxRows = 80;
const maxCellLength = 240;

function quoteIdentifier(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function seedTable(db: SqliteDatabase, table: SqliteTableFixture): void {
  const name = quoteIdentifier(table.name);
  db.run(`CREATE TABLE ${name} (${table.definition})`);
  const columns = table.columns.map(quoteIdentifier).join(", ");
  const parameters = table.columns.map(() => "?").join(", ");
  const insert = db.prepare(`INSERT INTO ${name} (${columns}) VALUES (${parameters})`);
  try {
    for (const row of table.rows) {
      insert.bind(row);
      insert.step();
      if ("reset" in insert && typeof (insert as { reset?: () => void }).reset === "function") {
        (insert as { reset: () => void }).reset();
      }
    }
  } finally {
    insert.free();
  }
}

function execute(
  db: SqliteDatabase,
  query: string,
  params?: SqliteLabRequest["params"]
): SqliteLabResult {
  const statements = db.iterateStatements(query);
  const first = statements.next();
  const statement = first.value;
  if (!statement) throw new Error("Enter a SQL statement.");
  if (params) statement.bind(params);
  const columns = statement.getColumnNames();
  const rows: (string | number | null)[][] = [];
  while (statement.step()) {
    if (rows.length >= maxRows) throw new Error("The practice result is limited to 80 rows.");
    rows.push(
      statement.get().map((value: string | number | null | Uint8Array) => {
        if (typeof value === "string" && value.length > maxCellLength) {
          throw new Error("A result cell is too long.");
        }
        return value instanceof Uint8Array ? "[binary]" : value;
      })
    );
  }
  if (!statements.next().done) throw new Error("Write one SQL statement for this step.");
  return { columns, rows };
}

export function runSqliteLab(
  SQL: SqliteStatic,
  { fixture, previous = [], setup, query, params, verify }: SqliteLabRequest
): SqliteLabResult {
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
