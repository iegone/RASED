import { proxyResponse } from "@/lib/server-api";
type Context = { params: Promise<{ id: string }> };
export async function POST(request: Request, context: Context) { const { id } = await context.params; return proxyResponse(`admin/vehicles/${id}/supervisors`, { method: "POST", body: await request.text() }); }
