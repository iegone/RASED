"use client";

import { Refine } from "@refinedev/core";
import routerProvider from "@refinedev/nextjs-router";
import { rasedDataProvider } from "@/lib/refine-data-provider";

export function RasedRefineProvider({ children }: { children: React.ReactNode }) {
  return <Refine
    dataProvider={rasedDataProvider}
    routerProvider={routerProvider}
    resources={[
      { name: "platform/tenants", list: "/platform", show: "/platform/tenants/:id", meta: { label: "العملاء" } },
      { name: "admin/schools", meta: { label: "المدارس" } },
      { name: "admin/users", meta: { label: "المستخدمون" } },
      { name: "admin/vehicles", meta: { label: "الحافلات" } },
      { name: "admin/students", meta: { label: "الطلاب" } },
    ]}
    options={{ syncWithLocation: true, disableTelemetry: true }}
  >{children}</Refine>;
}
