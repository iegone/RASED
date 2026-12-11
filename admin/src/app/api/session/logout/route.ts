import { backendRequest, clearSessionCookies } from "@/lib/server-api";

export async function POST() {
  await backendRequest("auth/logout", { method: "POST", body: "{}" }).catch(() => undefined);
  await clearSessionCookies();
  return new Response(null, { status: 204 });
}
