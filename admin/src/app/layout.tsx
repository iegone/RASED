import type { Metadata } from "next";
import { Suspense } from "react";
import { RasedRefineProvider } from "@/components/refine-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "RASED Admin",
  description: "لوحة إدارة منصة RASED للنقل المدرسي",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <body><Suspense fallback={<div className="loading-page">جاري تجهيز لوحة RASED...</div>}><RasedRefineProvider>{children}</RasedRefineProvider></Suspense></body>
    </html>
  );
}
