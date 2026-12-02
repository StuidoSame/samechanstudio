import { cookies, headers } from "next/headers";
import { resolveRequestLocale } from "./locale";
import { LOCALE_STORAGE_KEY } from "./types";

export async function getRequestLocale() {
  const [requestCookies, requestHeaders] = await Promise.all([cookies(), headers()]);
  return resolveRequestLocale(
    requestCookies.get(LOCALE_STORAGE_KEY)?.value ?? null,
    requestHeaders.get("accept-language"),
  );
}
