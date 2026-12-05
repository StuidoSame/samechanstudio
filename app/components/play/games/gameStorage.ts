export function gameObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function gameInt(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}

const MAX_SAVE_LENGTH = 250_000;

export type GameStorageAccess = Pick<Storage, "getItem" | "setItem">;

function readStoredGame<T>(key: string, validate: (value: unknown) => T | null, reader?: Pick<Storage, "getItem">) {
  try {
    const raw = (reader ?? window.localStorage).getItem(key);
    if (raw === null) return { raw, source: null, value: null };
    if (raw.length > MAX_SAVE_LENGTH) return null;
    const source: unknown = JSON.parse(raw);
    const value = validate(source);
    return value === null ? null : { raw, source, value };
  } catch {
    return null;
  }
}

export function readGame<T>(key: string, validate: (value: unknown) => T | null, reader?: Pick<Storage, "getItem">): T | null {
  return readStoredGame(key, validate, reader)?.value ?? null;
}

export function updateGame<T, U>(key: string, validate: (value: unknown) => T | null,
  update: (latest: T | null, missing: boolean) => U | null, serialize: ((value: U, source: unknown) => unknown) | undefined, storage: GameStorageAccess) {
  const stored = readStoredGame(key, validate, storage);
  const value = update(stored?.value ?? null, stored?.raw === null);
  if (!stored) return { value, persisted: false };
  if (value === null || Object.is(value, stored.value)) return { value, persisted: true };
  try {
    const raw = JSON.stringify(serialize ? serialize(value, stored.source) : value);
    if (raw.length > MAX_SAVE_LENGTH) return { value, persisted: false };
    if (stored.raw !== raw) storage.setItem(key, raw);
    return { value, persisted: true };
  } catch {
    return { value, persisted: false };
  }
}

export function editGameRaw<T>(key: string, raw: string | null, edit: (storage: GameStorageAccess) => T): { raw?: string; value: T } {
  let replacement: string | undefined;
  const value = edit({
    getItem(name) {
      if (name !== key) throw new Error("Save read outside its transaction");
      return replacement ?? raw;
    },
    setItem(name, next) {
      if (name !== key) throw new Error("Save write outside its transaction");
      replacement = next;
    },
  });
  return { raw: replacement, value };
}
