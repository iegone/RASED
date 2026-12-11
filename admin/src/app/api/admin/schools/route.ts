import { proxyResponse } from "@/lib/server-api";
export async function GET() { return proxyResponse("admin/schools"); }
export async function POST(request: Request) { return proxyResponse("admin/schools", { method: "POST", body: await request.text() }); }
