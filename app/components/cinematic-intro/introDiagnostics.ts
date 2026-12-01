/** A development-only pose rendered by the real intro; it never advances or dismisses itself. */
export function getIntroDiagnosticTime(search: string, development: boolean, maximumTime: number): number | null {
  if (!development) return null;
  const value = new URLSearchParams(search).get("introAt");
  if (value === null || value.trim() === "") return null;
  const time = Number(value);
  return Number.isFinite(time) ? Math.max(0, Math.min(maximumTime, time)) : null;
}
