import { proxyResponse } from "@/lib/server-api";

export async function GET() { return proxyResponse("platform/tenants"); }
export async function POST(request: Request) { return proxyResponse("platform/tenants", { method: "POST", body: await request.text() }); }
