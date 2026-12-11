import { redirect } from "next/navigation";
import { PlatformClient } from "@/components/platform-client";
import { backendRequest } from "@/lib/server-api";

export default async function PlatformPage() {
  const meResponse = await backendRequest("me");
  if (!meResponse.ok) redirect("/api/session/refresh?next=/platform");
  const me = await meResponse.json() as { data?: { isPlatformAdmin?: boolean } };
  if (!me.data?.isPlatformAdmin) redirect("/dashboard");
  return <PlatformClient />;
}
