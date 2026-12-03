export function gameObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function gameInt(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}

const MAX_SAVE_LENGTH = 250_000;

function readStoredGame<T>(key: string, validate: (value: unknown) => T | null) {
  try {
    const storage = window.localStorage;
    const raw = storage.getItem(key);
    if (raw === null) return { storage, raw, source: null, value: null };
    if (raw.length > MAX_SAVE_LENGTH) return null;
    const source: unknown = JSON.parse(raw);
    const value = validate(source);
    return value === null ? null : { storage, raw, source, value };
  } catch {
    return null;
  }
}

export function readGame<T>(key: string, validate: (value: unknown) => T | null): T | null {
  return readStoredGame(key, validate)?.value ?? null;
}

export function updateGame<T, U>(key: string, validate: (value: unknown) => T | null,
  update: (latest: T | null, missing: boolean) => U | null, serialize: (value: U, source: unknown) => unknown = value => value) {
  const stored = readStoredGame(key, validate);
  const value = update(stored?.value ?? null, stored?.raw === null);
  if (!stored) return { value, persisted: false };
  if (value === null || Object.is(value, stored.value)) return { value, persisted: true };
  try {
    const raw = JSON.stringify(serialize(value, stored.source));
    if (raw.length > MAX_SAVE_LENGTH) return { value, persisted: false };
    if (stored.raw !== raw) stored.storage.setItem(key, raw);
    return { value, persisted: true };
  } catch {
    return { value, persisted: false };
  }
}
