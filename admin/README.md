# RASED Admin

لوحة الإدارة المستقلة لمنصة RASED، مبنية باستخدام Next.js وTypeScript وتدعم RTL.

## التشغيل المحلي

```bash
cp .env.example .env.local
npm install
npm run dev
```

تعمل اللوحة افتراضيًا على `http://localhost:3001` وتتصل بالـAPI المحدد في `RASED_API_URL`.

## النشر الإنتاجي

النسخة المنشورة تعمل داخل Docker على `127.0.0.1:8093` ويعرضها Cloudflare Tunnel عبر:

```text
https://rased.iegone.com
```

لتشغيلها على الخادم:

```bash
cd /opt/rased-admin
docker compose up -d --build
```

## الأوامر

```bash
npm run dev
npm run lint
npm run typecheck
npm run build
```

لا تصل رموز JWT إلى JavaScript في المتصفح؛ تحفظ جلسة الإدارة داخل Cookies من نوع HttpOnly وتتعامل Route Handlers مع RASED API.
