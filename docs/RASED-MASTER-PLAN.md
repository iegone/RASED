# خطة RASED الرئيسية

> المرجع التنفيذي والمعماري الأساسي للمنصة
> الإصدار: 1.0
> آخر تحديث: 1 ديسمبر 2026
> الحالة: معتمدة للتنفيذ

## 1. طريقة استخدام هذه الوثيقة

هذه الوثيقة هي المصدر الأساسي لمتابعة تنفيذ RASED. عند إنجاز أي عنصر يجب:

1. تغيير حالته من `[ ]` إلى `[x]`.
2. إضافة رابط الملف أو الـPR أو نتيجة الاختبار بجواره عند الحاجة.
3. تحديث قسم «الحالة الحالية والخطوة التالية».
4. تسجيل أي قرار معماري جديد في سجل القرارات.
5. عدم اعتبار المرحلة مكتملة قبل تحقق شروط القبول الخاصة بها.

دلالات الحالة:

- `[x]` مكتمل ومختبر.
- `[ ]` لم يكتمل.
- `[~]` قيد التنفيذ.
- `[!]` متوقف على قرار أو خدمة خارجية.

## 2. الرؤية والنطاق

RASED منصة نقل مدرسي متعددة المؤسسات والفروع والمدارس، تربط ولي الأمر والمشرف والسائق والإدارة والحافلات وأجهزة IoT في نظام واحد، مع تتبع مباشر، حضور وصعود ونزول، تنبيهات، محادثات، تقارير وسجل تدقيق.

### التطبيقات المعتمدة

| التطبيق | المستخدمون | المسؤولية |
|---|---|---|
| RASED Parent | أولياء الأمور | متابعة الأبناء والرحلات والتنبيهات والغياب والأذونات والمحادثات |
| RASED Supervisor | المشرفون | تشغيل الرحلة، تسجيل الصعود والنزول، GPS والطوارئ |
| RASED Admin | إدارات المؤسسات والفروع والمدارس | إدارة الهيكل والمستخدمين والأسطول والمسارات والتقارير |
| RASED API | جميع التطبيقات والأجهزة | منطق الأعمال والصلاحيات والتكاملات وحفظ البيانات |
| RASED IoT Gateway | أجهزة GPS والكاميرات والتعرف على الوجه | استقبال وتوحيد والتحقق من أحداث الأجهزة |

### خارج نطاق النسخة الأولى

- محاسبة ورواتب السائقين.
- تحسين المسارات بالذكاء الاصطناعي.
- بيع أجهزة IoT أو إدارتها على مستوى نظام التشغيل.
- تخزين فيديو كاميرات طويل المدى داخل قاعدة البيانات.
- الاعتماد على التعرف على الوجه وحده لاتخاذ قرار نهائي بشأن حضور الطالب.

## 3. القرارات المعمارية المعتمدة

| الرقم | القرار | الحالة |
|---|---|---|
| D-001 | فصل تطبيق ولي الأمر عن تطبيق المشرف | معتمد |
| D-002 | لوحة الإدارة تطبيق Web مستقل | معتمد |
| D-003 | PostgreSQL قاعدة البيانات الرئيسية | معتمد |
| D-004 | عدم إضافة MongoDB للشات في المرحلة الحالية | معتمد |
| D-005 | Redis للحالة اللحظية وPub/Sub والـqueues والـcaching | معتمد |
| D-006 | Modular Monolith للباك إند بدل Microservices في البداية | معتمد |
| D-007 | دعم Multi-Tenant من البداية | معتمد |
| D-008 | هيكل مرن للمؤسسة ← الفرع ← المدرسة/الحرم | معتمد |
| D-009 | طبقة Notifications مستقلة عن مزود Push أو WhatsApp | معتمد |
| D-010 | WhatsApp Gateway الحالي قناة تجريبية/احتياطية وليس القناة الوحيدة للإنتاج | معتمد |
| D-011 | طبقة IoT مستقلة تدعم HTTPS Webhooks وMQTT | معتمد |
| D-012 | هاتف المشرف مصدر GPS احتياطي لجهاز الحافلة | معتمد |
| D-013 | Cloudflare R2 للمرفقات والصور واللقطات | معتمد مبدئيًا |
| D-014 | الاسم التجاري للتطبيقات RASED | معتمد |

## 4. التقنيات

### تطبيقات الهاتف

- Expo SDK 58.
- React Native + TypeScript.
- Expo Router.
- Expo SecureStore للجلسات.
- React Native Maps وGoogle Maps.
- Expo Notifications في المرحلة الأولى.
- WebSocket للتحديث المباشر.

### لوحة الإدارة

- Next.js + TypeScript.
- واجهة RTL عربية مع دعم الإنجليزية لاحقًا.
- نفس REST API وWebSocket المستخدمين في تطبيقات الهاتف.
- تصميم متجاوب للكمبيوتر والتابلت.

### الخادم والبنية التحتية

- Node.js + Fastify + TypeScript.
- PostgreSQL.
- Redis.
- MQTT broker مثل EMQX أو Mosquitto عند بدء IoT.
- Cloudflare Tunnel وHTTPS.
- Cloudflare R2 أو تخزين متوافق مع S3.
- Docker Compose حاليًا، مع إمكانية الانتقال إلى orchestration أكبر عند الحاجة الفعلية.

## 5. الهيكل المقترح للمستودع

```text
apps/
  parent/
  supervisor/
  admin/

services/
  api/
  iot-gateway/
  notification-worker/

packages/
  api-client/
  shared-types/
  validation/
  design-system/
  config/
```

الوضع الحالي قابل للعمل، لذلك تتم إعادة التنظيم على مرحلة واحدة مدروسة ولا يتم خلطها بتغيير قواعد البيانات.

## 6. نموذج تعدد المؤسسات

### الحدود الرئيسية

- `tenant`: العميل وحدود العزل والفوترة والإعدادات.
- `organization_unit`: وحدة إدارية داخل العميل.
- الوحدة قد تكون `organization` أو `branch` أو `school` أو `campus` أو `transport_center`.
- كل وحدة يمكن أن تحتوي وحدات أبناء باستخدام `parent_id`.
- كل طلب API يجب أن يُحل إلى `tenant_id` ونطاق وحدات مسموح بها.

### أمثلة مدعومة

```text
Tenant A
└── Organization
    ├── School 1
    ├── School 2
    ├── School 3
    └── School 4

Tenant B
└── School

Tenant C
└── Organization
    ├── Branch Muscat
    │   ├── School A
    │   └── School B
    └── Branch Sohar
        └── School C
```

### قواعد العزل

- لا يُقبل `tenant_id` من التطبيق كمرجع ثقة؛ يُستخرج من الجلسة أو مفتاح الجهاز.
- كل جدول تشغيلي يحتوي `tenant_id`.
- الكيانات المدرسية تحتوي `unit_id` أو `school_id` حسب وظيفتها.
- جميع القيود الفريدة تشمل `tenant_id` عند الحاجة.
- الاختبارات يجب أن تثبت استحالة قراءة أو تعديل بيانات Tenant آخر.

## 7. نموذج البيانات الأساسي

### المؤسسات والإعدادات

- [x] `tenants`
- [ ] `tenant_settings`
- [x] `organization_units`
- [ ] `unit_settings`
- [ ] `academic_years`
- [ ] `terms`
- [ ] `calendars`
- [ ] `holidays`

### الهوية والصلاحيات

- [ ] `users`
- [ ] `user_identities`
- [x] `roles`
- [x] `permissions`
- [x] `role_permissions`
- [x] `user_role_scopes`
- [x] `refresh_tokens` بشكل أولي
- [ ] `device_tokens`
- [ ] `login_attempts`
- [ ] `audit_logs`

الأدوار الأساسية:

```text
platform_admin
tenant_admin
organization_admin
branch_admin
school_admin
dispatcher
supervisor
driver
parent
support_agent
```

### الطلاب وأولياء الأمور

- [ ] `students`
- [ ] `parent_profiles`
- [ ] `parent_students`
- [ ] `student_enrollments`
- [ ] `classes`
- [ ] `student_home_locations`
- [ ] `student_emergency_contacts`
- [ ] `student_vendor_identities`

### الأسطول والأفراد

- [ ] `vehicles`
- [ ] `vehicle_documents`
- [ ] `drivers`
- [ ] `supervisors`
- [ ] `vehicle_assignments`
- [ ] `driver_assignments`
- [ ] `supervisor_assignments`
- [ ] `maintenance_records`

يجب أن تكون التعيينات مؤرخة بـ`valid_from` و`valid_to` للحفاظ على التاريخ.

### المسارات والمحطات

- [ ] `routes`
- [ ] `route_versions`
- [ ] `route_stops`
- [ ] `student_route_assignments`
- [ ] `geofences`

لا يتم تعديل مسار مستخدم في رحلة تاريخية؛ يتم إنشاء Version جديد.

### الرحلات والحضور

- [ ] `trip_schedules`
- [x] `trips` بشكل أولي
- [x] `trip_students` بشكل أولي
- [ ] `trip_events`
- [ ] `trip_locations`
- [ ] `attendance_records`
- [ ] `attendance_confirmations`
- [ ] `incident_reports`

حالات الرحلة:

```text
scheduled → ready → active → paused → completed
                            ↘ cancelled
```

حالات الطالب داخل الرحلة:

```text
expected
waiting
boarded
dropped
absent
not_found
excused
```

### الغياب والأذونات

- [x] `absences` بشكل أولي
- [x] `permissions` بشكل أولي
- [ ] `permission_types`
- [ ] `permission_approvals`
- [ ] `permission_events`

دورة الإذن:

```text
pending → approved/rejected → used/expired/cancelled
```

### الشات

- [ ] `conversations`
- [ ] `conversation_members`
- [ ] `messages`
- [ ] `message_receipts`
- [ ] `message_attachments`
- [ ] `message_events`
- [ ] `conversation_moderation_actions`

### الإشعارات

- [ ] `notifications`
- [ ] `notification_recipients`
- [ ] `notification_deliveries`
- [ ] `notification_preferences`
- [ ] `notification_templates`
- [ ] `notification_outbox`
- [ ] `external_provider_events`

### IoT

- [ ] `iot_vendors`
- [ ] `iot_devices`
- [ ] `iot_device_credentials`
- [ ] `iot_device_assignments`
- [ ] `iot_vendor_mappings`
- [ ] `iot_events`
- [ ] `iot_device_health`
- [ ] `iot_command_queue`
- [ ] `iot_command_results`

## 8. تقسيم الباك إند

```text
modules/
  auth/
  tenants/
  organization-units/
  users/
  students/
  fleet/
  routes/
  trips/
  tracking/
  attendance/
  permissions/
  notifications/
  chat/
  reports/
  audit/
  integrations/
```

كل Module يحتوي على:

```text
routes
schemas
service
repository
policies
events
tests
```

### قواعد الـAPI

- المسار الأساسي: `/api/v1`.
- Validation لجميع body/query/params.
- Error envelope موحد.
- Pagination باستخدام cursor للقوائم الكبيرة.
- `Idempotency-Key` للعمليات الحساسة والتكاملات.
- Request ID لكل طلب.
- OpenAPI هو المرجع الرسمي للعقود.

## 9. المصادقة والصلاحيات

- [x] تسجيل الدخول باستخدام الهاتف وكلمة المرور بشكل أولي.
- [x] Access token وRefresh token rotation بشكل أولي.
- [ ] Access token قصير العمر.
- [ ] إلغاء جميع الجلسات من لوحة الإدارة.
- [ ] OTP لاستعادة الحساب وتأكيد الهاتف.
- [~] RBAC مرتبط بنطاق `organization_unit`.
- [ ] سياسات دقيقة للطالب والرحلة والحافلة.
- [ ] Rate limiting لتسجيل الدخول وOTP.
- [ ] سجل تدقيق لتغيير الصلاحيات.
- [~] اختبارات عزل Tenant واختبارات تصعيد الصلاحيات.

## 10. محرك الرحلات

- [x] بدء وإنهاء رحلة من تطبيق المشرف بشكل أولي.
- [x] تسجيل صعود ونزول وغياب الطالب بشكل أولي.
- [ ] إنشاء رحلة من جدول زمني.
- [ ] تعيين الحافلة والسائق والمشرف قبل التشغيل.
- [ ] Snapshot للمسار والطلاب عند بدء الرحلة.
- [ ] منع أكثر من رحلة نشطة لنفس الحافلة.
- [ ] دعم إيقاف واستئناف الرحلة.
- [ ] دعم تغيير الحافلة أو المشرف مع Audit event.
- [ ] Geofencing للمحطات والمدرسة والمنزل.
- [ ] اكتشاف التأخير والانحراف عن المسار.
- [ ] SOS وإدارة الحوادث.
- [ ] إغلاق تلقائي مضبوط للرحلات المنسية.

### شروط قبول محرك الرحلات

- لا يستطيع مشرف تشغيل حافلة غير مخصصة له.
- لا يظهر الطالب في رحلة غير مساره أو مدرسته.
- كل تغيير حالة ينتج `trip_event` واحدًا فقط.
- إعادة نفس الطلب لا تكرر الصعود أو التنبيه.
- يمكن إعادة بناء تسلسل الرحلة من الأحداث.

## 11. التتبع المباشر

### المصادر

1. جهاز GPS الحافلة.
2. هاتف المشرف كمصدر احتياطي.
3. آخر موقع موثوق مع بيان أنه قديم.

### خط التنفيذ

```text
GPS Device / Supervisor Phone
          ↓
IoT Gateway / Tracking API
          ↓
Redis latest location
          ↓ WebSocket
Parent App + Admin Dashboard
          ↓
PostgreSQL sampled history
```

### قائمة التنفيذ

- [ ] أذونات الموقع في تطبيق المشرف.
- [ ] إرسال الموقع أثناء الرحلة النشطة فقط.
- [ ] Background location وفق سياسات Android وiOS.
- [ ] Endpoint آمن لاستقبال الموقع.
- [ ] Redis لتخزين آخر موقع وحالة المصدر.
- [ ] Sampling قبل التخزين التاريخي.
- [ ] WebSocket channels مع صلاحيات.
- [ ] كشف stale location.
- [ ] اختيار أفضل مصدر تلقائيًا.
- [ ] عرض المصدر والدقة وآخر تحديث.
- [ ] سياسة الاحتفاظ بسجل المواقع.

### أهداف الأداء

- وصول الموقع للتطبيق خلال 10 ثوانٍ في الظروف الطبيعية.
- عدم إرسال تحديث إذا لم تتحرك الحافلة إلا heartbeat دوري.
- عدم تخزين كل نقطة خام إلى الأبد.
- استمرار تجميع النقاط مؤقتًا عند ضعف الشبكة ثم إرسالها بالترتيب.

## 12. طبقة IoT

### البروتوكولات

- HTTPS JSON Webhook للأجهزة التي تدعم Push.
- MQTT لأجهزة القياس المستمر.
- RTSP أو بروتوكول المزود للفيديو، خارج الـAPI الأساسي.

### الصيغة الداخلية الموحدة

```json
{
  "eventId": "vendor-event-id",
  "tenantId": "resolved-server-side",
  "deviceId": "device-id",
  "vehicleId": "vehicle-id",
  "type": "student.face_detected",
  "occurredAt": "2026-12-01T07:15:10Z",
  "payload": {}
}
```

### أنواع الأحداث الأساسية

```text
location.updated
student.face_detected
student.boarded
student.dropped
camera.snapshot
camera.offline
device.online
device.offline
vehicle.ignition_on
vehicle.ignition_off
sos.triggered
```

### قائمة التنفيذ

- [ ] Device Registry.
- [ ] مفاتيح منفصلة لكل جهاز.
- [ ] HMAC signature أو mTLS.
- [ ] منع تكرار `eventId`.
- [ ] التحقق من timestamp وclock skew.
- [ ] Vendor adapters.
- [ ] Raw event quarantine للأحداث غير الصالحة.
- [ ] Device health dashboard.
- [ ] Remote command queue عند دعم الجهاز.
- [ ] Simulator لاختبار GPS وFace JSON دون جهاز فعلي.
- [ ] توثيق onboarding لكل مزود.

## 13. التعرف على الوجه والكاميرات

- [ ] ربط `vendorPersonId` بالطالب داخل Tenant محدد.
- [ ] حفظ درجة الثقة والوقت والجهاز ونتيجة التحقق.
- [ ] حد ثقة قابل للضبط لكل مزود.
- [ ] تأكيد المشرف عند انخفاض الثقة.
- [ ] عدم تحويل الحدث إلى حضور نهائي دون قواعد واضحة.
- [ ] تخزين اللقطات في R2 وليس PostgreSQL.
- [ ] روابط موقعة ومحدودة المدة للصور.
- [ ] صلاحيات خاصة لمشاهدة اللقطات.
- [ ] سياسة موافقة واحتفاظ وحذف للبيانات الحساسة.
- [ ] سجل كامل لمن شاهد أو نزّل صورة.

## 14. الشات

### النطاق الأول

- ولي الأمر ↔ مشرف الرحلة.
- ولي الأمر ↔ إدارة المدرسة.
- الإدارة ↔ المشرف/السائق.
- محادثات مرتبطة بالطالب أو الرحلة عند الحاجة.

### التقنية

- PostgreSQL هو مصدر الحقيقة.
- WebSocket للتسليم اللحظي.
- Redis Pub/Sub للتوسّع والحضور والكتابة.
- R2 للمرفقات.
- لا يُستخدم WhatsApp كمصدر الحقيقة للمحادثات داخل RASED.

### قائمة التنفيذ

- [ ] إنشاء المحادثات حسب سياسات المدرسة.
- [ ] إرسال واستقبال الرسائل.
- [ ] delivered/read receipts.
- [ ] Presence وtyping indicators.
- [ ] مرفقات بروابط موقعة.
- [ ] حظر أنواع الملفات الخطرة وفحص الحجم.
- [ ] إغلاق المحادثة أو نقلها لموظف آخر.
- [ ] الإبلاغ والمراجعة الإدارية.
- [ ] سياسة الاحتفاظ والتصدير.
- [ ] Push عند وجود رسالة والمستخدم غير متصل.
- [ ] Pagination واختبارات الترتيب وعدم التكرار.

## 15. الإشعارات وWhatsApp

### القنوات

- In-app: إلزامية لكل إشعار قابل للعرض.
- Push: القناة الأساسية للهاتف.
- WhatsApp: الأحداث المهمة وبموافقة المستخدم.
- SMS: الطوارئ أو fallback وفق إعداد العميل.
- Email: التقارير والدعوات الإدارية.

### سياسة المزودين

- الـNotification Service لا يعرف تفاصيل تطبيق الهاتف.
- كل مزود ينفذ Adapter موحدًا.
- فشل مزود لا يفقد الإشعار.
- كل محاولة تسليم لها status وprovider reference.
- Deduplication key يمنع التكرار.
- قواعد القناة قابلة للضبط لكل Tenant.

### WhatsApp Gateway الحالي

- [x] خدمة API + Worker + PostgreSQL + Redis موجودة على السيرفر.
- [x] Outbox مفعل داخل الخدمة.
- [x] تم التأكد أنها تستخدم `whatsapp-web.js`.
- [ ] بناء Adapter داخلي لها.
- [ ] Webhook لحالة التسليم والفشل.
- [ ] Rate limits وحدود batch.
- [ ] مراقبة الجلسة وQR والانقطاع.
- [ ] عدم استخدامها كالقناة الإنتاجية الوحيدة.
- [ ] إعداد WhatsApp Business Cloud API الرسمية للإنتاج.
- [ ] إدارة Templates والموافقات واللغة.

### الأحداث التي ترسل تنبيهًا

- بدء/إنهاء الرحلة.
- صعود/نزول/غياب الطالب.
- تأخر أو انحراف الحافلة.
- تغيير الحافلة أو المشرف.
- الأذونات والغياب.
- SOS والحوادث.
- رسالة محادثة غير مقروءة.
- تعطل جهاز مهم.

## 16. لوحة الإدارة

### المرحلة الأساسية

- [ ] تسجيل الدخول واختيار النطاق الإداري.
- [ ] Dashboard للمؤسسة/الفرع/المدرسة.
- [ ] إدارة الهيكل التنظيمي.
- [ ] إدارة المستخدمين والأدوار.
- [ ] إدارة الطلاب وأولياء الأمور.
- [ ] إدارة الحافلات والسائقين والمشرفين.
- [ ] إدارة المسارات والمحطات.
- [ ] جدولة وتعيين الرحلات.
- [ ] خريطة الرحلات النشطة.
- [ ] إدارة الغياب والأذونات.
- [ ] مركز الإشعارات.
- [ ] حالة أجهزة IoT.
- [ ] سجل التدقيق.

### المرحلة المتقدمة

- [ ] تقارير الالتزام بالمواعيد.
- [ ] تقارير الحضور والغياب.
- [ ] تقارير المسارات والمسافات.
- [ ] تقارير أداء الأجهزة.
- [ ] تصدير CSV/PDF.
- [ ] إعدادات العلامة التجارية لكل Tenant.
- [ ] إعدادات القنوات والقوالب والاحتفاظ.

## 17. تطبيق ولي الأمر

- [x] واجهة أولية وهوية RASED.
- [x] تسجيل الدخول والجلسة الآمنة.
- [x] ربط أولي للأبناء والرحلات والمدرسة والحافلة.
- [x] شاشات الغياب والأذونات بشكل أولي.
- [ ] تحديث العقود لدعم Multi-Tenant.
- [ ] اختيار الطالب عند وجود أبناء في مدارس مختلفة.
- [ ] خريطة لحظية عبر WebSocket.
- [ ] حالة الموقع ومصدره وآخر تحديث.
- [ ] Push Notifications.
- [ ] Chat كامل.
- [ ] إعدادات القنوات والموافقة على WhatsApp.
- [ ] Accessibility واختبار أحجام الخط.
- [ ] اختبارات RTL وAndroid/iOS.
- [ ] حالات Offline وRetry واضحة.

## 18. تطبيق المشرف

- [x] تطبيق منفصل وهوية RASED Supervisor.
- [x] تسجيل دخول مخصص لدور المشرف.
- [x] Dashboard للرحلة والطلاب.
- [x] بدء وإنهاء الرحلة.
- [x] تسجيل الصعود والنزول والغياب.
- [ ] دعم Multi-Tenant والنطاق التنظيمي.
- [ ] GPS foreground/background.
- [ ] Offline queue لإجراءات الطلاب والمواقع.
- [ ] مزامنة ومنع التكرار بعد عودة الشبكة.
- [ ] QR أو NFC كوسيلة حضور إضافية مستقبلًا.
- [ ] عرض أحداث التعرف على الوجه وتأكيدها.
- [ ] SOS والإبلاغ عن حادث.
- [ ] Push وChat.
- [ ] Device/vehicle health المختصر.

## 19. الأمن والخصوصية

- [ ] Secrets خارج المستودع والتطبيقات.
- [ ] تشفير الاتصالات TLS فقط.
- [ ] تشفير الأسرار والحقول الحساسة عند الحاجة.
- [ ] Rotation لمفاتيح JWT والأجهزة والمزودين.
- [ ] Rate limiting حسب IP والمستخدم والجهاز.
- [ ] حماية WebSocket وإعادة التحقق من الصلاحية.
- [ ] منع IDOR واختبارات نطاق Tenant.
- [ ] Security headers وCORS مضبوط لكل بيئة.
- [ ] فحص dependencies وcontainer images.
- [ ] Audit log غير قابل للتعديل من المستخدمين العاديين.
- [ ] سياسة احتفاظ وحذف وتصدير بيانات.
- [ ] موافقات واضحة للموقع وWhatsApp والبيانات الحساسة.
- [ ] خطة استجابة للحوادث الأمنية.
- [ ] مراجعة خصوصية وتشريعات قبل الإنتاج.

## 20. الاختبارات

### Unit

- [ ] صلاحيات الأدوار والنطاقات.
- [ ] حالات الرحلة والطالب.
- [ ] اختيار مصدر GPS.
- [ ] Notification routing وdeduplication.
- [ ] IoT normalization والتحقق من التوقيع.

### Integration

- [x] Migration على قاعدة فارغة وترقية بيانات Legacy.
- [x] سماح Tenant Admin ورفض Parent لمسارات الإدارة آليًا.
- [ ] PostgreSQL repositories.
- [ ] Redis وqueues.
- [ ] REST API وWebSocket.
- [ ] WhatsApp adapter باستخدام mock server.
- [ ] MQTT وHTTP IoT adapters.

### End-to-End

- [ ] إنشاء Tenant ومؤسسة ومدرسة.
- [ ] إنشاء ولي أمر وطالب ومسار وحافلة ومشرف.
- [ ] تشغيل رحلة كاملة.
- [ ] GPS من البداية للنهاية.
- [ ] صعود ونزول وتنبيهات ولي الأمر.
- [ ] إذن وغياب.
- [ ] Chat وإيصالات القراءة.
- [ ] انقطاع الشبكة ثم المزامنة.
- [ ] منع الوصول بين مؤسستين.

### جودة تطبيقات Expo

- [x] TypeScript وLint ينجحان حاليًا للتطبيقين.
- [x] Android export ينجح حاليًا للتطبيقين.
- [ ] `expo-doctor` قبل كل Build إصدار.
- [ ] EAS development builds.
- [ ] اختبارات أجهزة Android فعلية بمقاسات مختلفة.
- [ ] اختبارات iOS فعلية.
- [ ] اختبارات استهلاك البطارية أثناء GPS.

## 21. المراقبة والتشغيل

- [ ] Structured logs مع request/tenant/user/device IDs.
- [ ] Metrics للـAPI والـDB وRedis والـqueues.
- [ ] Error tracking لتطبيقات الهاتف والويب والخادم.
- [ ] Health checks وreadiness checks.
- [ ] Alerts لتعطل API أو DB أو Redis أو WhatsApp أو MQTT.
- [ ] تنبيه للأجهزة التي لم ترسل heartbeat.
- [ ] Dashboard للـlatency ونسب الأخطاء وتسليم الإشعارات.
- [ ] إخفاء كلمات المرور والتوكنات وبيانات الأطفال من logs.

## 22. النسخ الاحتياطي والتعافي

- [x] PostgreSQL backup دوري موجود بشكل أولي.
- [ ] اختبار restore فعلي ومؤرخ.
- [ ] نسخ R2 وسياسة versioning/lifecycle.
- [ ] نسخ إعدادات Redis المهمة أو إمكانية إعادة بنائها.
- [ ] توثيق RPO/RTO مع العميل.
- [ ] Runbook لتعطل قاعدة البيانات.
- [ ] Runbook لتعطل WhatsApp أو Push.
- [ ] Runbook لفقد جهاز أو تسريب مفتاح جهاز.

أهداف مبدئية:

- RPO لا يزيد عن 24 ساعة في التجربة، ويُخفض قبل الإنتاج.
- RTO ساعتان للخدمات الأساسية في المرحلة الإنتاجية الأولى.

## 23. مراحل التنفيذ

### المرحلة 0 — تثبيت المرجع والقرارات

- [x] اعتماد فصل التطبيقات.
- [x] اعتماد RASED كاسم.
- [x] اعتماد PostgreSQL وعدم إضافة MongoDB حاليًا.
- [x] اعتماد Multi-Tenant وIoT وNotification abstraction.
- [x] إنشاء هذه الخطة.

### المرحلة 1 — أساس Multi-Tenant والصلاحيات

- [x] migrations للجداول الأساسية.
- [x] Tenant context وorganization hierarchy.
- [~] RBAC scoped permissions.
- [x] ترحيل البيانات الحالية إلى Tenant تجريبي.
- [~] اختبارات العزل.

**شرط الإنجاز:** مستخدم المؤسسة يرى فروعه ومدارسه فقط، ومستخدم المدرسة لا يستطيع الوصول لمدرسة أخرى.

### المرحلة 2 — البيانات الرئيسية ولوحة الإدارة الأولى

- [ ] إدارة المؤسسات والفروع والمدارس.
- [ ] إدارة الحسابات والأدوار.
- [ ] إدارة الطلاب وأولياء الأمور.
- [ ] إدارة الأسطول والمسارات والتعيينات.

**شرط الإنجاز:** يمكن تجهيز رحلة كاملة من لوحة الإدارة دون تعديل قاعدة البيانات يدويًا.

### المرحلة 3 — رحلة كاملة بين المشرف وولي الأمر

- [ ] تحديث تطبيق المشرف للنموذج الجديد.
- [ ] تحديث تطبيق ولي الأمر.
- [ ] Trip events وidempotency.
- [ ] اختبار رحلة ذهاب وعودة كاملتين.

**شرط الإنجاز:** كل حالة طالب تظهر بصورة متسقة في التطبيقين ولوحة الإدارة.

### المرحلة 4 — GPS وRealtime

- [ ] Redis وWebSocket.
- [ ] GPS هاتف المشرف.
- [ ] خريطة ولي الأمر والإدارة.
- [ ] offline buffering وstale detection.

**شرط الإنجاز:** موقع حافلة متحركة يظهر خلال 10 ثوانٍ مع بيان المصدر وآخر تحديث.

### المرحلة 5 — الإشعارات

- [ ] In-app + Push.
- [ ] Notification outbox.
- [ ] Adapter للـWhatsApp Gateway الحالي.
- [ ] إعداد القناة الرسمية للإنتاج.

**شرط الإنجاز:** فشل أي مزود لا يفقد الإشعار، ولا يصل نفس الحدث مرتين.

### المرحلة 6 — الشات

- [ ] PostgreSQL chat schema.
- [ ] WebSocket + Redis Pub/Sub.
- [ ] مرفقات وreceipts وmoderation.

**شرط الإنجاز:** المحادثات معزولة حسب Tenant وصلاحية المستخدم وتعمل بعد إعادة الاتصال.

### المرحلة 7 — IoT

- [ ] Device Registry وcredentials.
- [ ] HTTP/MQTT ingestion.
- [ ] GPS device adapter.
- [ ] Face/CAM adapter وconfirmation flow.
- [ ] Device health dashboard.

**شرط الإنجاز:** جهاز محاكى ثم جهاز فعلي يرسلان أحداثًا موثقة تتحول إلى Trip/Attendance events صحيحة.

### المرحلة 8 — التقارير والتقوية والإطلاق

- [ ] تقارير الإدارة.
- [ ] Security review.
- [ ] Load وbattery tests.
- [ ] Privacy/retention review.
- [ ] EAS builds وسياسة الخصوصية وصفحات المتاجر.
- [ ] Monitoring وrunbooks وrestore test.

**شرط الإنجاز:** نجاح Pilot فعلي لمدرسة واحدة ثم مؤسسة متعددة المدارس.

## 24. ترتيب الأولويات الحالي

1. Multi-Tenant schema والـRBAC.
2. لوحة إدارة أساسية لإدخال البيانات دون SQL.
3. رحلة كاملة مستقرة بين المشرف وولي الأمر.
4. GPS الهاتف وRealtime.
5. Push وWhatsApp abstraction.
6. Chat.
7. أجهزة GPS/CAM/Face الفعلية.
8. التقارير والإطلاق.

## 25. الحالة الحالية والخطوة التالية

### مكتمل حاليًا

- [x] هوية RASED والشعار وإعدادات التطبيقين.
- [x] تطبيق ولي أمر أولي وربط API أساسي.
- [x] تطبيق مشرف منفصل وربط الرحلة والطلاب.
- [x] Fastify + PostgreSQL داخل Containers.
- [x] Cloudflare HTTPS endpoint.
- [x] JWT وRefresh tokens بشكل أولي.
- [x] بدء/إنهاء الرحلة وتغيير حالة الطالب بشكل أولي.
- [x] فحص بنية WhatsApp Gateway الحالية.
- [x] إنشاء أول حساب Tenant Admin واختبار صلاحيات الإدارة.

### الخطوة التالية المعتمدة

- [x] تصميم وتنفيذ Migration المرحلة الأولى لـ`tenants` و`organization_units` و`user_role_scopes`.
- [x] نشر Migration على بيئة الاختبار مع نسخة احتياطية واختبار ولي الأمر والمشرف.
- [ ] إنشاء Tenant تجريبي يحتوي منظمة وفرعين ومدارس متعددة.
- [x] ترحيل الحسابات والطلاب والحافلات الحالية إلى الـTenant التجريبي.
- [x] بناء أول endpoints للهيكل الإداري والصلاحيات.
- [ ] بدء لوحة RASED Admin بعد ثبات العقود.

## 26. قرارات ما زالت مفتوحة

- [!] اسم النطاق النهائي للمنصة والـAPI.
- [!] مزود WhatsApp Business الرسمي ورقم الإرسال.
- [!] أول موديلات أجهزة GPS/CAM/Face المطلوب دعمها.
- [!] مدة الاحتفاظ بالمواقع واللقطات والمحادثات لكل عميل.
- [!] قواعد موافقة ولي الأمر على التعرف على الوجه.
- [!] نموذج الاشتراك والفوترة وحدود كل باقة.
- [!] هل السائق يحتاج تطبيقًا مستقلًا أم يظل دوره إداريًا فقط.
- [!] دعم العربية فقط في النسخة الأولى أم العربية والإنجليزية معًا.

## 27. تعريف الإنجاز لأي مهمة

لا تُغلق المهمة إلا عند تحقق ما ينطبق عليها:

- [ ] الكود مكتوب ومراجع.
- [ ] Migration قابلة للتطبيق والتراجع بطريقة آمنة.
- [ ] Validation والصلاحيات مطبقة.
- [ ] Unit/Integration tests موجودة وناجحة.
- [ ] TypeScript وLint ناجحان.
- [ ] لا توجد أسرار أو بيانات حساسة في الكود أو logs.
- [ ] API contract موثق.
- [ ] حالات الخطأ والـoffline واضحة للمستخدم.
- [ ] تمت تجربة المسار على Android وiOS أو الويب حسب النطاق.
- [ ] تم تحديث هذه الخطة وحالة الإنجاز.

## 28. سجل التحديثات

| التاريخ | الإصدار | التغيير |
|---|---|---|
| 2026-12-01 | 1.2 | إضافة أول Tenant Admin وسكربت آمن وقابل لإعادة الاستخدام لإنشاء مديري العملاء |
| 2026-12-01 | 1.1 | تنفيذ ونشر أساس Multi-Tenant وRBAC الأولي واختبارات Migration ومسارات الإدارة |
| 2026-12-01 | 1.0 | إنشاء الخطة الرئيسية واعتماد Multi-Tenant وIoT وNotification abstraction وPostgreSQL للشات |
