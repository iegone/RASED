import { proxyResponse } from "@/lib/server-api";
export async function GET() { return proxyResponse("admin/dashboard"); }
