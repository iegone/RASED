import { proxyResponse } from "@/lib/server-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const { id } = await context.params;
  return proxyResponse(`platform/tenants/${id}`);
}

export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  return proxyResponse(`platform/tenants/${id}`, { method: "PATCH", body: await request.text() });
}

export async function DELETE(_request: Request, context: Context) {
  const { id } = await context.params;
  return proxyResponse(`platform/tenants/${id}`, { method: "DELETE" });
}
