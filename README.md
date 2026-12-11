# RASED

نسخة عربية لتطبيق متابعة باصات المدارس، مبنية بـ React Native وExpo SDK 58 وتعمل على Android وiOS والويب.

الخطة المعمارية والتنفيذية وقائمة متابعة الإنجاز موجودة في [خطة RASED الرئيسية](docs/RASED-MASTER-PLAN.md)، وهي المرجع المعتمد لتحديث حالة المشروع وقراراته.

## الموجود حاليًا

- لوحة رئيسية لولي الأمر وحالة الرحلة النشطة وإجراءات سريعة.
- الرحلات السابقة والحالية مع التصفية حسب الطالب.
- تتبع مباشر، تفاصيل الحافلة والسائق والمشرفة، ومسار الرحلة.
- ملفات الأبناء والمدرسة وموقع المنزل.
- الغياب والأذونات والتنبيهات.
- محادثات المشرفين والمدرسة.
- إعدادات الحساب واللغة والتنبيهات والبطاقات والدعم.
- شاشة دخول حقيقية وتخزين آمن للجلسة وربط REST API ببيئة الاختبار.

## التشغيل

يفضل استخدام Node.js 24 LTS، ثم:

```bash
npm install
npm start
```

بعد ظهور رمز QR افتح المشروع باستخدام Expo Go، أو استخدم:

```bash
npm run android
npm run ios
npm run web
```

## تطبيق المشرف

تطبيق RASED Supervisor منفصل داخل `supervisor/` حتى يمكن تشغيله واختباره بالتوازي مع تطبيق ولي الأمر:

```bash
cd supervisor
npm install
npm start
```

النسخة الحالية تسمح للمشرف ببدء رحلة الذهاب أو العودة، مشاهدة الأبناء والغياب والأذونات، تسجيل الصعود أو النزول أو الغياب، وإنهاء الرحلة. بيانات الدخول التجريبية محفوظة على السيرفر فقط وليست ضمن ملفات التطبيق العامة.

## فحوص الجودة

```bash
npm run lint
npx tsc --noEmit
npx expo-doctor
```

## إعداد السيرفر

انسخ `.env.example` إلى `.env.local` وأدخل القيم العامة الخاصة ببيئة الاختبار:

```env
EXPO_PUBLIC_API_URL=https://api.example.com/api/mobile
EXPO_PUBLIC_CHAT_URL=https://api.example.com/chat
EXPO_PUBLIC_USE_MOCKS=false
EXPO_PUBLIC_REQUEST_TIMEOUT_MS=15000
```

متغيرات `EXPO_PUBLIC_` تظهر داخل نسخة التطبيق، لذلك لا تضع فيها كلمات مرور SSH أو مفاتيح خاصة أو أي server secret. رمز دخول المستخدم يُستلم من API بعد تسجيل الدخول ولا يُكتب في ملف البيئة.

طبقة الاتصال موجودة في `src/services/api/`، ومسارات ولي الأمر الأساسية مربوطة طبقًا لتحليل التطبيق المرجعي.

بيئة الاختبار الحالية متصلة عبر HTTPS على:

```text
https://rased-api.iegone.com
```

لوحة إدارة RASED منشورة على:

```text
https://rased.iegone.com
```

الـBackend موجود في `server/` ويعمل في Containers منفصلة لـFastify وPostgreSQL، مع Cloudflare Tunnel مستقل وJWT وrefresh token rotation.

## Google Maps

الخرائط الفعلية تعمل عبر `react-native-maps` على Android وiOS، وعبر Google Maps Embed على الويب. للاختبار داخل Expo Go لا تحتاج إعدادًا native إضافيًا. قبل بناء نسخة المتجر أضف مفاتيح مقيّدة في `.env.local`:

```env
EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY=
GOOGLE_MAPS_ANDROID_API_KEY=
GOOGLE_MAPS_IOS_API_KEY=
```

- مفتاح الويب: قيّده بـHTTP referrers وبـMaps Embed API فقط.
- مفتاح Android: قيّده بالحزمة `com.iegone.rased` وبصمة SHA-1 وبـMaps SDK for Android فقط.
- مفتاح iOS: قيّده بالـbundle ID `com.iegone.rased` وبـMaps SDK for iOS فقط.
- Routes وPlaces وGeocoding ستعمل من خلال الـBackend بمفتاح server منفصل ومقيّد بعنوان IP، ولا يوضع هذا المفتاح في أي متغير `EXPO_PUBLIC_`.

## الخطوات التالية للإنتاج

1. ربط GPS حي من تطبيق المشرف مع سجل نقاط الرحلة.
2. إضافة إشعارات Push لحالات صعود ونزول الطالب.
3. إضافة اختبارات آلية، سياسة خصوصية، وبناء نسخ المتاجر.
