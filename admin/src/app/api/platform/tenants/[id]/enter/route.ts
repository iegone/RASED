import { authenticatedBackendRequest, beginSupportSession } from "@/lib/server-api";

type Context = { params: Promise<{ id: string }> };
type Session = { accessToken: string; refreshToken: string; expiresIn: number; user: unknown };

export async function POST(_request: Request, context: Context) {
  const { id } = await context.params;
  const response = await authenticatedBackendRequest(`platform/tenants/${id}/support-session`, { method: "POST", body: "{}" });
  const payload = await response.text();
  if (!response.ok) return new Response(payload, { status: response.status, headers: { "Content-Type": "application/json" } });
  await beginSupportSession(JSON.parse(payload) as Session);
  return Response.json({ destination: "/dashboard" });
}
