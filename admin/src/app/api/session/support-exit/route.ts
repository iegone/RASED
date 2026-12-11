import { authenticatedBackendRequest, restorePlatformSessionCookies } from "@/lib/server-api";

export async function POST() {
  await authenticatedBackendRequest("auth/logout", { method: "POST", body: "{}" }).catch(() => undefined);
  const restored = await restorePlatformSessionCookies();
  return Response.json({ destination: restored ? "/platform" : "/login" });
}
