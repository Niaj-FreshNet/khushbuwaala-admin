// File: src/middleware.ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtDecode } from "jwt-decode";

interface DecodedToken {
  role?: string;
  exp: number;
}

export function proxy(request: NextRequest) {
  // ✅ Check for both common cookie names just to be safe
  const token = request.cookies.get("accessToken")?.value || request.cookies.get("access_token")?.value;
  const currentPath = request.nextUrl.pathname;

  // 1. If visiting the login page but already authenticated
  if (currentPath === "/login") {
    if (token) {
      try {
        const userInfo = jwtDecode<DecodedToken>(token);
        if (userInfo.exp && userInfo.exp * 1000 >= Date.now()) {
          const role = userInfo.role?.toUpperCase();
          if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
            return NextResponse.redirect(new URL('/', request.url));
          }
          if (role === 'INVESTOR') {
            return NextResponse.redirect(new URL('/investor', request.url));
          }
          if (role === 'SALESMAN') {
            return NextResponse.redirect(new URL('/sales/add-sales', request.url));
          }
        }
      } catch {
        return NextResponse.next();
      }
    }
    return NextResponse.next();
  }

  // 2. Protect ALL dashboard routes AND the root ("/") from logged-out users
  const isProtectedRoute =
    currentPath === "/" ||
    currentPath.startsWith("/dashboard") ||
    currentPath.startsWith("/admin") ||
    currentPath.startsWith("/orders") ||
    currentPath.startsWith("/sales") ||
    currentPath.startsWith("/products") ||
    currentPath.startsWith("/stock") ||
    currentPath.startsWith("/categories") ||
    currentPath.startsWith("/finance") ||
    currentPath.startsWith("/expense") ||
    currentPath.startsWith("/discounts") ||
    currentPath.startsWith("/blogs") ||
    currentPath.startsWith("/reviews") ||
    currentPath.startsWith("/customer-list") ||
    currentPath.startsWith("/role-manager") ||
    currentPath.startsWith("/investor") ||
    currentPath.startsWith("/manage-investor") ||
    currentPath.startsWith("/price-list") ||
    currentPath.startsWith("/account") ||
    currentPath.startsWith("/payments") ||
    currentPath.startsWith("/carts") ||
    currentPath.startsWith("/materials") ||
    currentPath.startsWith("/fragrance-families") ||
    currentPath.startsWith("/courier-payouts") ||
    currentPath.startsWith("/storefront") ||
    currentPath.startsWith("/fragrance-data") ||
    currentPath.startsWith("/scent-review") ||
    currentPath.startsWith("/ledger") ||
    currentPath.startsWith("/ai-briefing") ||
    currentPath.startsWith("/scent-guide") ||
    currentPath.startsWith("/policy-pages") ||
    currentPath.startsWith("/messages");

  if (isProtectedRoute) {
    if (!token) {
      // the sign-in page first tries to renew the session silently, then comes back here
      const login = new URL("/login", request.url);
      login.searchParams.set("redirect", currentPath + request.nextUrl.search);
      return NextResponse.redirect(login);
    }

    try {
      const userInfo = jwtDecode<DecodedToken>(token);

      // An expired pass is let through: the page renews it silently with the long-lived
      // cookie (baseApi), and only if that fails does it go to the sign-in page. (Sending people
      // to the sign-in page here made them type their password every 3 days.) Every API call
      // is still checked by the backend, so nothing is shown without a valid pass.

      const role = userInfo.role?.toUpperCase();
      if (role !== "SUPER_ADMIN" && role !== "ADMIN" && role !== 'SALESMAN' && role !== 'INVESTOR') {
        return NextResponse.redirect(new URL("/login", request.url));
      }

      // Price sheet: Super Admin and Admin only
      // admin-only screens (the API refuses other roles too; this just sends them home instead of to an error)
      const adminOnly = currentPath.startsWith("/price-list") || currentPath.startsWith("/storefront") || currentPath.startsWith("/fragrance-data") || currentPath.startsWith("/scent-review") || currentPath.startsWith("/ai-briefing") || currentPath.startsWith("/scent-guide") || currentPath.startsWith("/messages");
      if (adminOnly && role !== "SUPER_ADMIN" && role !== "ADMIN") {
        const home = role === "SALESMAN" ? "/sales/add-sales" : role === "INVESTOR" ? "/investor" : "/login";
        return NextResponse.redirect(new URL(home, request.url));
      }

      // Super Admin only: the shop's policy pages (the API refuses saves from others too)
      if (currentPath.startsWith("/policy-pages") && role !== "SUPER_ADMIN") {
        const home = role === "ADMIN" ? "/" : role === "SALESMAN" ? "/sales/add-sales" : role === "INVESTOR" ? "/investor" : "/login";
        return NextResponse.redirect(new URL(home, request.url));
      }
    } catch {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/dashboard/:path*",
    "/admin/:path*",
    "/orders/:path*",
    "/sales/:path*",
    "/products/:path*",
    "/stock/:path*",
    "/categories/:path*",
    "/finance/:path*",
    "/expense/:path*",
    "/discounts/:path*",
    "/blogs/:path*",
    "/reviews/:path*",
    "/customer-list/:path*",
    "/role-manager/:path*",
    "/investor/:path*",
    "/manage-investor/:path*",
    "/price-list/:path*",
    // Next requires a literal list here: keep it in sync with isProtectedRoute above
    "/account/:path*",
    "/payments/:path*",
    "/messages/:path*",
    "/carts/:path*",
    "/materials/:path*",
    "/fragrance-families/:path*",
    "/courier-payouts/:path*",
    "/storefront/:path*",
    "/fragrance-data/:path*",
    "/scent-review/:path*",
    "/ledger/:path*",
    "/ai-briefing/:path*",
    "/scent-guide/:path*",
    "/policy-pages/:path*",
  ],
};