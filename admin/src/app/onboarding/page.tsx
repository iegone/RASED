import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { OnboardingClient } from "@/components/onboarding-client";
import { backendRequest } from "@/lib/server-api";

export default async function OnboardingPage() {
  const response = await backendRequest("admin/onboarding");
  if (!response.ok) redirect("/api/session/refresh?next=/onboarding");
  const payload = await response.json() as { data?: { onboardingStatus?: string; name?: string } };
  if (payload.data?.onboardingStatus === "completed") redirect("/dashboard");
  const supportMode = (await cookies()).has("rased_platform_refresh");
  return <OnboardingClient tenantName={payload.data?.name ?? "العميل الجديد"} supportMode={supportMode} />;
}
