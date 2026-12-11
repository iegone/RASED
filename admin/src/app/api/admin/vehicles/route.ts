import { proxyResponse } from "@/lib/server-api";
export async function GET() { return proxyResponse("admin/vehicles"); }
export async function POST(request: Request) { return proxyResponse("admin/vehicles", { method: "POST", body: await request.text() }); }
