export function gameObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function gameInt(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}

export function readGame<T>(key: string, validate: (value: unknown) => T | null): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw && raw.length <= 250_000 ? validate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveGame<T>(key: string, value: T) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Storage may be full or unavailable. The window remains playable. */ }
}
