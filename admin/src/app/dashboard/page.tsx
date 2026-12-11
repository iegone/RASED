import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { DashboardClient } from "@/components/dashboard-client";
import { backendRequest } from "@/lib/server-api";

export default async function DashboardPage() {
  const meResponse = await backendRequest("me");
  if (!meResponse.ok) redirect("/api/session/refresh?next=/dashboard");
  const me = await meResponse.json() as { data?: { isPlatformAdmin?: boolean } };
  if (me.data?.isPlatformAdmin) redirect("/platform");
  const onboardingResponse = await backendRequest("admin/onboarding");
  if (!onboardingResponse.ok) redirect("/api/session/refresh?next=/dashboard");
  const onboarding = await onboardingResponse.json() as { data?: { onboardingStatus?: string } };
  if (onboarding.data?.onboardingStatus !== "completed") redirect("/onboarding");
  const supportMode = (await cookies()).has("rased_platform_refresh");
  return <DashboardClient supportMode={supportMode} />;
}
