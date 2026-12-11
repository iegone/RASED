import { NextResponse } from "next/server";
import { refreshSessionCookies } from "@/lib/server-api";

function safeDestination(request: Request) {
  const value = new URL(request.url).searchParams.get("next");
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export async function GET(request: Request) {
  const session = await refreshSessionCookies();
  return NextResponse.redirect(new URL(session ? safeDestination(request) : "/login", request.url));
}
