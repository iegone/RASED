import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage() {
  const cookieStore = await cookies();
  if (cookieStore.has("rased_access") || cookieStore.has("rased_refresh")) redirect("/dashboard");
  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="login-card">
          <div className="login-brand">
            <span className="brand-mark" aria-hidden="true" />
            <div><h1>RASED</h1><p>منصة النقل المدرسي الذكي</p></div>
          </div>
          <h2>مرحبًا بعودتك</h2>
          <p>سجل الدخول لإدارة المدارس والمستخدمين ومتابعة عمليات النقل.</p>
          <LoginForm />
        </div>
      </section>
      <section className="login-art" aria-hidden="true">
        <div className="art-content">
          <div className="art-icon">RASED</div>
          <h2>إدارة أوضح.<br />رحلات أكثر أمانًا.</h2>
          <p>منصة واحدة تربط الإدارة والمدرسة والمشرف وولي الأمر في تجربة تشغيل موحّدة.</p>
        </div>
      </section>
    </main>
  );
}
