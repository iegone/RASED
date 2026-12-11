"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/session/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: form.get("phone"), password: form.get("password") }),
    }).catch(() => null);
    if (!response?.ok) {
      const payload = response ? await response.json().catch(() => ({})) as { message?: string } : {};
      setError(payload.message ?? "تعذر الاتصال بالخادم. حاول مرة أخرى.");
      setLoading(false);
      return;
    }
    const payload = await response.json().catch(() => ({})) as { user?: { isPlatformAdmin?: boolean } };
    router.replace(payload.user?.isPlatformAdmin ? "/platform" : "/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={submit}>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="field"><label htmlFor="phone">رقم الهاتف</label><input id="phone" name="phone" type="tel" dir="ltr" placeholder="+968 9XXX XXXX" autoComplete="username" required /></div>
      <div className="field"><label htmlFor="password">كلمة المرور</label><input id="password" name="password" type="password" placeholder="••••••••••••" autoComplete="current-password" required minLength={8} /></div>
      <button className="primary-button wide-button" disabled={loading}>{loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}</button>
    </form>
  );
}
