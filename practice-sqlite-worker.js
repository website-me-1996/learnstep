import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm-browser.wasm?url";
import { runSqliteLab } from "./practice-sqlite.js";

let sqlite;
self.onmessage = async ({ data }) => {
  let SQL;
  try {
    sqlite ??= initSqlJs({ locateFile: () => wasmUrl });
    SQL = await sqlite;
  } catch (error) {
    self.postMessage({ id: data.id, fatal: true, error: String(error.message || error).slice(0, 500) });
    return;
  }
  try {
    const result = runSqliteLab(SQL, data.request);
    self.postMessage({ id: data.id, result });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error.message || error).slice(0, 500) });
  }
};
