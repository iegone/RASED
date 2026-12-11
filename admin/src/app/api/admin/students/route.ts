import { proxyResponse } from "@/lib/server-api";
export async function GET() { return proxyResponse("admin/students"); }
export async function POST(request: Request) { return proxyResponse("admin/students", { method: "POST", body: await request.text() }); }
