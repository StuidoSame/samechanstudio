export const GAME_STORAGE_DATABASE = "same-studio-game-saves";
export const GAME_STORAGE_RECORDS = "saves";
export const GAME_STORAGE_RECEIPTS = "receipts";

const DATABASE_VERSION = 1;
const MAX_RAW_LENGTH = 250_000;
const OPERATION_ID = /^[\da-f]{32}$/;

type StoredSave = {
  version: 1;
  raw: string | null;
  importedLegacy: string | null;
};

export type GameStorageResult<T> =
  | { status: "committed"; value: T }
  | { status: "duplicate" }
  | { status: "failed" };

type Edit<T> = { raw?: string; value: T; receipt?: boolean };

let opening: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (opening) return opening;
  const pending = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(GAME_STORAGE_DATABASE, DATABASE_VERSION);
    let blocked = false;
    request.onupgradeneeded = event => {
      if (blocked || event.oldVersion !== 0) {
        request.transaction?.abort();
        return;
      }
      request.result.createObjectStore(GAME_STORAGE_RECORDS);
      request.result.createObjectStore(GAME_STORAGE_RECEIPTS);
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Game storage database is blocked"));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      if (blocked || !database.objectStoreNames.contains(GAME_STORAGE_RECORDS)
        || !database.objectStoreNames.contains(GAME_STORAGE_RECEIPTS)) {
        database.close();
        reject(new Error("Game storage database has an unsupported schema"));
        return;
      }
      database.onclose = () => { if (opening === pending) opening = undefined; };
      database.onversionchange = () => {
        if (opening === pending) opening = undefined;
        database.close();
      };
      resolve(database);
    };
  });
  opening = pending;
  void pending.catch(() => { if (opening === pending) opening = undefined; });
  return pending;
}

function readLegacy(key: string): string | null {
  return window.localStorage.getItem(key);
}

function validRaw(raw: unknown): raw is string | null {
  return raw === null || (typeof raw === "string" && raw.length <= MAX_RAW_LENGTH);
}

function storedSave(value: unknown): StoredSave {
  if (typeof value === "object" && value !== null && Object.keys(value).length === 3
    && "version" in value && value.version === 1
    && "raw" in value && validRaw(value.raw)
    && "importedLegacy" in value && validRaw(value.importedLegacy)) {
    return { version: 1, raw: value.raw, importedLegacy: value.importedLegacy };
  }
  throw new Error("Game storage record has an unsupported schema");
}

async function transact<T>(key: string, edit: (save: StoredSave) => Edit<T>, operationId?: string): Promise<GameStorageResult<T>> {
  if (operationId !== undefined && !OPERATION_ID.test(operationId)) return { status: "failed" };
  try {
    const database = await openDatabase();
    return await new Promise<GameStorageResult<T>>(resolve => {
      const scopes = operationId === undefined ? [GAME_STORAGE_RECORDS] : [GAME_STORAGE_RECORDS, GAME_STORAGE_RECEIPTS];
      const transaction = database.transaction(scopes, "readwrite", { durability: "strict" });
      const saves = transaction.objectStore(GAME_STORAGE_RECORDS);
      const receipts = operationId === undefined ? undefined : transaction.objectStore(GAME_STORAGE_RECEIPTS);
      let outcome: GameStorageResult<T> = { status: "failed" };
      transaction.oncomplete = () => resolve(outcome);
      transaction.onabort = () => resolve({ status: "failed" });
      if (saves.keyPath !== null || saves.autoIncrement || (receipts && (receipts.keyPath !== null || receipts.autoIncrement))) {
        transaction.abort();
        return;
      }
      const current = saves.get(key);
      current.onsuccess = () => {
        try {
          const missing = current.result === undefined;
          // Claim a key once. An inaccessible legacy store is different from a missing key.
          const legacy = missing ? readLegacy(key) : undefined;
          if (legacy !== undefined && !validRaw(legacy)) throw new Error("Legacy game save exceeds the storage limit");
          const save = legacy === undefined ? storedSave(current.result) : { version: 1 as const, raw: legacy, importedLegacy: legacy };

          function write() {
            const result = edit(save);
            if (result.raw !== undefined && (typeof result.raw !== "string" || !validRaw(result.raw))) {
              throw new Error("Game save is not a bounded serialized value");
            }
            if (missing || (result.raw !== undefined && result.raw !== save.raw)) {
              saves.put({ ...save, raw: result.raw ?? save.raw }, key);
            }
            if (operationId !== undefined && (result.receipt ?? result.raw !== undefined)) {
              receipts?.add(true, [key, operationId]);
            }
            outcome = { status: "committed", value: result.value };
          }

          if (operationId === undefined || !receipts) {
            write();
            return;
          }
          const receipt = receipts.get([key, operationId]);
          receipt.onsuccess = () => {
            try {
              if (receipt.result === undefined) write();
              else if (receipt.result === true && !missing) outcome = { status: "duplicate" };
              else transaction.abort();
            } catch { transaction.abort(); }
          };
        } catch { transaction.abort(); }
      };
    });
  } catch {
    return { status: "failed" };
  }
}

export function readGameStorage(key: string) {
  return transact(key, save => ({ value: save.raw }));
}

/** Keep legacy bytes read-only and report whether an older tab wrote after import. */
export async function hasGameLegacyChanges(key: string): Promise<boolean | null> {
  const result = await transact(key, save => ({ value: readLegacy(key) !== save.importedLegacy }));
  return result.status === "committed" ? result.value : null;
}

/** Edit must be synchronous. Success is reported when the transaction commits. */
export function transactGameStorage<T>(key: string, edit: (raw: string | null) => Edit<T>, operationId?: string) {
  return transact(key, save => edit(save.raw), operationId);
}

export function newGameOperationId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
}
