import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeReturnTo } from "@/lib/return-to";
import { supabaseEnv } from "./env";

// Login and sign-up: logged-in users are sent on to where they were going.
const AUTH_PAGES = ["/accedi", "/registrati"];
// Pages guests may open (guest mode). Everything else requires login: /profilo, /benvenuto,
// and personal pages such as /notizie/salvati.
const PUBLIC_PAGES = ["/home", "/storie", "/notizie", "/prevenzione", "/aiuto", "/termini"];
const PRIVATE_SUBPAGES = ["/notizie/salvati"];

const startsWith = (path: string, page: string) => path === page || path.startsWith(`${page}/`);

/** Refreshes the Supabase session cookie and guards pages. Called from proxy.ts. */
export async function updateSession(request: NextRequest) {
  const { url, key } = supabaseEnv();
  let response = NextResponse.next({ request });
  let cacheHeaders: Record<string, string> = {};

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        cacheHeaders = { ...cacheHeaders, ...headers };
        Object.entries(cacheHeaders).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Do not run code between createServerClient and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isAuthPage = AUTH_PAGES.some((p) => startsWith(path, p));
  const isPublic =
    PUBLIC_PAGES.some((p) => startsWith(path, p)) && !PRIVATE_SUBPAGES.some((p) => startsWith(path, p));

  if (path === "/") return redirectKeepingCookies(request, "/home", response, cacheHeaders);

  if (user && isAuthPage) {
    const next = safeReturnTo(request.nextUrl.searchParams.get("next")) ?? "/home";
    return redirectKeepingCookies(request, next, response, cacheHeaders);
  }

  if (!user && !isAuthPage && !isPublic) {
    const next = safeReturnTo(`${path}${request.nextUrl.search}`);
    const target = next ? `/accedi?next=${encodeURIComponent(next)}` : "/accedi";
    return redirectKeepingCookies(request, target, response, cacheHeaders);
  }

  return response;
}

function redirectKeepingCookies(
  request: NextRequest,
  pathWithQuery: string,
  from: NextResponse,
  headers: Record<string, string>,
) {
  // pathWithQuery is always an internal path (checked with safeReturnTo or written here).
  const target = new URL(pathWithQuery, request.nextUrl.origin);
  const redirect = NextResponse.redirect(target);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  Object.entries(headers).forEach(([k, v]) => redirect.headers.set(k, v));
  return redirect;
}
