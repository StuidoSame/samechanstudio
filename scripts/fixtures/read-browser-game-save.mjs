import { GAME_STORAGE_DATABASE, GAME_STORAGE_RECORDS } from "../../app/components/play/games/transactionalGameStorage.ts";

export async function readBrowserGameSave(page, key) {
  return page.evaluate(readGameSave, browserGameSaveParameters(key));
}

export function browserGameSaveParameters(key) {
  return { database: GAME_STORAGE_DATABASE, records: GAME_STORAGE_RECORDS, key };
}

export function readGameSave({ database, records, key }) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(database);
    open.onupgradeneeded = () => open.transaction.abort();
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const connection = open.result;
      const transaction = connection.transaction(records, "readonly");
      const request = transaction.objectStore(records).get(key);
      transaction.oncomplete = () => {
        connection.close();
        try { resolve(JSON.parse(request.result?.raw ?? "null")); }
        catch (error) { reject(error); }
      };
      transaction.onabort = () => {
        connection.close();
        reject(transaction.error);
      };
    };
  });
}
