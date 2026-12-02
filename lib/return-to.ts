// Return-to links after login or sign-up. Safe in client and server code.

const AUTH_PATHS = ["/accedi", "/registrati", "/benvenuto"];

/**
 * Returns `value` only if it is an internal path of this site (like "/storie?topic=Sonno"),
 * otherwise null. Blocks other sites ("https://…", "//…", "/\…") and the login pages themselves.
 */
export function safeReturnTo(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 500) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;

  const base = "http://internal.invalid";
  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    return null;
  }
  // Check again after normalising: "/..//evil.com" becomes "//evil.com", which browsers treat as another site.
  if (url.origin !== base || url.pathname.startsWith("//")) return null;
  if (AUTH_PATHS.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Adds ?next=… to an auth page link when there is a safe place to return to. */
export function withReturnTo(authPath: "/accedi" | "/registrati" | "/benvenuto", returnTo: string | null | undefined) {
  const safe = safeReturnTo(returnTo);
  return safe ? `${authPath}?next=${encodeURIComponent(safe)}` : authPath;
}
