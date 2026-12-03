const BASE_HEADERS = {
  "Permissions-Policy": "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};

export function createContentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}'`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    `style-src-elem 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: https://is1-ssl.mzstatic.com https://play-lh.googleusercontent.com",
    "font-src 'self'",
    "manifest-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
  ].join("; ");
}

export function createRenderRequest(request: Request) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const policy = createContentSecurityPolicy(btoa(String.fromCharCode(...bytes)));
  const headers = new Headers(request.headers);
  // Vinext reads the request CSP to nonce its SSR and hydration scripts.
  headers.set("Content-Security-Policy", policy);
  headers.delete("Content-Security-Policy-Report-Only");
  return { request: new Request(request, { headers }), policy };
}

export function protectResponse(response: Response, url: URL, policy?: string): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(BASE_HEADERS)) headers.set(name, value);
  if (url.protocol === "https:" && url.hostname === "samestudio.kr") {
    headers.set("Strict-Transport-Security", "max-age=86400");
  }
  if (policy && headers.get("Content-Type")?.split(";", 1)[0].trim().toLowerCase() === "text/html") {
    headers.set("Content-Security-Policy", policy);
    headers.set("Cache-Control", "no-store, must-revalidate");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
