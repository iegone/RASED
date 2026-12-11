import { proxyResponse } from "@/lib/server-api";

export async function GET() { return proxyResponse("admin/onboarding"); }
export async function POST(request: Request) { return proxyResponse("admin/onboarding", { method: "POST", body: await request.text() }); }
