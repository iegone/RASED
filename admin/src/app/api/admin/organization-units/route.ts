import { proxyResponse } from "@/lib/server-api";
export async function GET() { return proxyResponse("admin/organization-units"); }
export async function POST(request: Request) { return proxyResponse("admin/organization-units", { method: "POST", body: await request.text() }); }
