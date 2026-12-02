import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/forgot", "/auth", "/api/enquiry", "/manifest.webmanifest"];

export async function updateSession(request: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const path = request.nextUrl.pathname;
    const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

    // If env vars are missing, allow public paths and redirect others to login
    if (!supabaseUrl || !supabaseKey) {
      if (isPublic) return NextResponse.next({ request });
      const url = request.nextUrl.clone();
      url.pathname = "/login"; url.search = "";
      return NextResponse.redirect(url);
    }

    let response = NextResponse.next({ request });
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(list) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    // Validates the session with Supabase (not just the cookie).
    const { data: { user } } = await supabase.auth.getUser();
    if (!user && !isPublic) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = path !== "/" ? `?next=${encodeURIComponent(path)}` : "";
      return NextResponse.redirect(url);
    }
    if (user && path === "/login") {
      const url = request.nextUrl.clone(); url.pathname = "/"; url.search = "";
      return NextResponse.redirect(url);
    }
    return response;
  } catch {
    // Fail open to login rather than crashing
    const url = request.nextUrl.clone();
    url.pathname = "/login"; url.search = "";
    return NextResponse.redirect(url);
  }
}