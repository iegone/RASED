import { proxyResponse } from "@/lib/server-api";
export async function GET() { return proxyResponse("admin/users"); }
export async function POST(request: Request) { return proxyResponse("admin/users", { method: "POST", body: await request.text() }); }
