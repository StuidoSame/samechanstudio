import { NextResponse, type NextRequest } from "next/server";

const DOCUMENT_REDIRECTS: Readonly<Record<string, string>> = {
  "/support.html": "/support/",
  "/privacy.html": "/privacy/",
  "/terms.html": "/terms/",
};

/** Mirror existing public/_redirects in the application and local preview. */
export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/$/, "");
  const destination = DOCUMENT_REDIRECTS[path];
  if (!destination) return NextResponse.next();
  // A plain URL preserves the canonical slash. NextURL derives trailingSlash
  // from the .html source and can otherwise serialize /support/ as /support.
  const url = new URL(request.url);
  url.pathname = destination;
  return NextResponse.redirect(url, 301);
}

export const config = {
  matcher: ["/support.html", "/support.html/", "/privacy.html", "/privacy.html/", "/terms.html", "/terms.html/"],
};
