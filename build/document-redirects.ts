import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

const DOCUMENT_ALIASES = new Set(["/support.html", "/privacy.html", "/terms.html"]);

/** Reuse the deployed static-host rules without extending their URL scope. */
export function createDocumentRedirectHandler(root: string) {
  const rules = new Map<string, string>();
  const source = readFileSync(resolve(root, "public", "_redirects"), "utf8");
  for (const line of source.split(/\r?\n/)) {
    const [from, to, status, extra] = line.trim().split(/\s+/);
    if (!DOCUMENT_ALIASES.has(from)) continue;
    if (status !== "301" || to !== `${from.slice(0, -5)}/` || extra || rules.has(from)) {
      throw new Error(`Invalid or duplicate document alias in public/_redirects: ${from}`);
    }
    rules.set(from, to);
  }
  if (rules.size !== DOCUMENT_ALIASES.size) throw new Error("Missing existing document alias in public/_redirects");

  return (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const url = request.url ?? "/";
    const queryStart = url.indexOf("?");
    const pathname = queryStart < 0 ? url : url.slice(0, queryStart);
    const target = rules.get(pathname.endsWith("/") ? pathname.slice(0, -1) : pathname);
    if (!target) return next();
    // Preserve the raw encoded query, including duplicate keys and ordering.
    // Matching raw whitelisted paths never resolves traversal or external URLs.
    response.writeHead(301, { Location: target + (queryStart < 0 ? "" : url.slice(queryStart)) });
    response.end();
  };
}

/** Run before Vinext's trailing-slash normalization in local Vite servers. */
export function documentRedirects(): Plugin {
  let handler: ReturnType<typeof createDocumentRedirectHandler>;
  return {
    name: "same-studio-document-redirects",
    configResolved(config) { handler = createDocumentRedirectHandler(config.root); },
    configureServer(server) { server.middlewares.use(handler); },
    configurePreviewServer(server) { server.middlewares.use(handler); },
  };
}
