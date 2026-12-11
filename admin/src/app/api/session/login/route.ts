import { createSessionCookies, getApiBaseUrl } from "@/lib/server-api";

export async function POST(request: Request) {
  const body = await request.text();
  const response = await fetch(`${getApiBaseUrl()}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    cache: "no-store",
  });
  const payload = await response.text();
  if (!response.ok) return new Response(payload, { status: response.status, headers: { "Content-Type": "application/json" } });
  const session = JSON.parse(payload) as { accessToken: string; refreshToken: string; expiresIn: number; user: unknown };
  await createSessionCookies(session);
  return Response.json({ user: session.user });
}
