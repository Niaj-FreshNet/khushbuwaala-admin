// Keeping staff signed in.
//
// Why people were asked to sign in again and again (2026-12-03):
//  - The sign-in pass was saved in a cookie that ended when the browser closed, so on a phone
//    (where the browser is closed all the time) every visit started at the sign-in page.
//  - The page guard (proxy.ts) sent anyone whose pass had expired (every 3 days) to the sign-in
//    page, although the long-lived "refresh" cookie could have given a new pass silently.
//  - The long-lived cookie itself was never renewed, so it ran out 7 days after signing in.
// Now the pass cookie lives as long as the pass, an expired pass is renewed silently, and each
// renewal also renews the long-lived cookie (backend), so staff who open the admin at least once
// a week stay signed in.
import Cookies from "js-cookie";
import { jwtDecode } from "jwt-decode";

/** Save the sign-in pass where the pages (localStorage) and the page guard (cookie) can see it. */
export function saveAccessToken(token: string) {
  localStorage.setItem("accessToken", token);
  // Host-only (admin subdomain); also clear any old site-wide copy.
  Cookies.remove("accessToken", { path: "/", domain: ".khushbuwaala.com" });
  let expires: Date | undefined;
  try {
    const { exp } = jwtDecode<{ exp?: number }>(token);
    // kept a little past the pass's own end, so the guard can still see who it was and let
    // the page renew it silently
    if (exp) expires = new Date(exp * 1000 + 30 * 24 * 60 * 60 * 1000);
  } catch {
    /* not a pass we can read: a session cookie then */
  }
  Cookies.set("accessToken", token, {
    path: "/",
    expires,
    secure: window.location.protocol === "https:",
    sameSite: "lax",
  });
}

export function clearAccessToken() {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  Cookies.remove("accessToken", { path: "/" });
  Cookies.remove("accessToken", { path: "/", domain: ".khushbuwaala.com" });
}

/** Ask the backend for a new pass with the long-lived cookie. Null when the session is over. */
export async function renewAccessToken(): Promise<string | null> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/refresh-token`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) return null;
    const body = await res.json();
    const token: string | undefined = body?.data?.accessToken;
    if (!token) return null;
    saveAccessToken(token);
    return token;
  } catch {
    return null;
  }
}
