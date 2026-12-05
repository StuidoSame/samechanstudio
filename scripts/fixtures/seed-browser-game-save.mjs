import { GAME_STORAGE_DATABASE, GAME_STORAGE_RECORDS } from "../../app/components/play/games/transactionalGameStorage.ts";

/** Overwrite a fixture in an isolated, loopback QA profile between scenarios. */
export async function seedBrowserGameSave(page, key, value) {
  await page.evaluate(({ database, records, key, raw }) => new Promise((resolve, reject) => {
    if (!["127.0.0.1", "localhost", "[::1]"].includes(location.hostname)) throw new Error("Fixture requires loopback");
    localStorage.setItem(key, raw);
    const open = indexedDB.open(database);
    let missing = false;
    open.onupgradeneeded = () => { missing = true; open.transaction.abort(); };
    open.onerror = () => { if (missing) resolve(); else reject(open.error); };
    open.onsuccess = () => {
      const connection = open.result;
      const transaction = connection.transaction(records, "readwrite");
      transaction.objectStore(records).put({ version: 1, raw, importedLegacy: raw }, key);
      transaction.oncomplete = () => { connection.close(); resolve(); };
      transaction.onabort = () => { connection.close(); reject(transaction.error); };
    };
  }), { database: GAME_STORAGE_DATABASE, records: GAME_STORAGE_RECORDS, key, raw: JSON.stringify(value) });
}
