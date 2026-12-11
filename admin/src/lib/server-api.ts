import { cookies } from "next/headers";

const apiBaseUrl = (process.env.RASED_API_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export async function backendRequest(path: string, init: RequestInit = {}) {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("rased_access")?.value;
  return requestWithAccessToken(path, init, accessToken);
}

async function requestWithAccessToken(path: string, init: RequestInit = {}, accessToken?: string) {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(`${apiBaseUrl}/api/v1/${path}`, { ...init, headers, cache: "no-store" });
}

export async function refreshSessionCookies() {
  const cookieStore = await cookies();

  const refreshToken = cookieStore.get("rased_refresh")?.value;
  if (!refreshToken) {
    await clearSessionCookies();
    return null;
  }
  const refreshResponse = await fetch(`${apiBaseUrl}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
    cache: "no-store",
  });
  if (!refreshResponse.ok) {
    await clearSessionCookies();
    return null;
  }
  const session = await refreshResponse.json() as { accessToken: string; refreshToken: string; expiresIn: number };
  await createSessionCookies(session);
  return session;
}

export async function authenticatedBackendRequest(path: string, init: RequestInit = {}) {
  let response = await backendRequest(path, init);
  if (response.status === 401) {
    const session = await refreshSessionCookies();
    if (session) response = await requestWithAccessToken(path, init, session.accessToken);
  }
  return response;
}

export async function proxyResponse(path: string, init: RequestInit = {}) {
  const response = await authenticatedBackendRequest(path, init);
  const body = await response.text();
  return new Response(body, {
    status: response.status,
    headers: { "Content-Type": response.headers.get("content-type") ?? "application/json" },
  });
}

export async function createSessionCookies(session: { accessToken: string; refreshToken: string; expiresIn: number }) {
  const cookieStore = await cookies();
  cookieStore.set("rased_access", session.accessToken, { ...cookieOptions, maxAge: session.expiresIn });
  cookieStore.set("rased_refresh", session.refreshToken, { ...cookieOptions, maxAge: 60 * 60 * 24 * 30 });
}

export async function clearSessionCookies() {
  const cookieStore = await cookies();
  cookieStore.delete("rased_access");
  cookieStore.delete("rased_refresh");
}

export async function beginSupportSession(session: { accessToken: string; refreshToken: string; expiresIn: number }) {
  const cookieStore = await cookies();
  const platformAccess = cookieStore.get("rased_access")?.value;
  const platformRefresh = cookieStore.get("rased_refresh")?.value;
  if (!platformAccess || !platformRefresh) throw new Error("PLATFORM_SESSION_MISSING");
  cookieStore.set("rased_platform_access", platformAccess, { ...cookieOptions, maxAge: 60 * 60 * 2 });
  cookieStore.set("rased_platform_refresh", platformRefresh, { ...cookieOptions, maxAge: 60 * 60 * 2 });
  await createSessionCookies(session);
}

export async function restorePlatformSessionCookies() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("rased_platform_access")?.value;
  const refreshToken = cookieStore.get("rased_platform_refresh")?.value;
  if (accessToken && refreshToken) {
    cookieStore.set("rased_access", accessToken, { ...cookieOptions, maxAge: 60 * 60 * 2 });
    cookieStore.set("rased_refresh", refreshToken, { ...cookieOptions, maxAge: 60 * 60 * 24 * 30 });
  } else {
    cookieStore.delete("rased_access");
    cookieStore.delete("rased_refresh");
  }
  cookieStore.delete("rased_platform_access");
  cookieStore.delete("rased_platform_refresh");
  return Boolean(accessToken && refreshToken);
}

export async function isSupportSession() {
  return (await cookies()).has("rased_platform_refresh");
}

export function getApiBaseUrl() { return apiBaseUrl; }
