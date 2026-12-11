import { proxyResponse } from "@/lib/server-api";
export async function GET() { return proxyResponse("admin/trips"); }
export async function POST(request: Request) { return proxyResponse("admin/trips", { method: "POST", body: await request.text() }); }
