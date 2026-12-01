export const currentTrip = {
  id: 'trip-101', direction: 'ذهاب', status: 'في الطريق إلى المدرسة', eta: '12 دقيقة', distance: '4.8 كم', busNumber: 'باص 14',
  plate: 'م س ٣٨٢١', driver: 'أحمد منصور', supervisor: 'أ. سارة علي', supervisorPhone: '+968 9214 1091', lastUpdate: 'منذ دقيقة',
};

export const children = [
  { id: '1', name: 'يوسف أحمد', grade: 'الصف الخامس', classroom: '5/أ', status: 'داخل الباص', emoji: '👦🏻', bus: 'باص 14', attendance: '96%' },
  { id: '2', name: 'ليان أحمد', grade: 'الصف الثاني', classroom: '2/ب', status: 'في المدرسة', emoji: '👧🏻', bus: 'باص 08', attendance: '100%' },
];

export const alerts = [
  { id: '1', title: 'يوسف ركب الباص', body: 'تم تسجيل صعود يوسف بنجاح من محطة المنزل.', time: '07:02 ص', icon: '✓', color: '#1A9B72', unread: true },
  { id: '2', title: 'الباص اقترب', body: 'الباص على بعد محطتين. برجاء الاستعداد.', time: '06:54 ص', icon: '◉', color: '#3977D0', unread: true },
  { id: '3', title: 'تحديث موعد الرحلة', body: 'رحلة العودة اليوم ستبدأ الساعة 01:40 م.', time: 'أمس', icon: '↻', color: '#F0A72E', unread: false },
  { id: '4', title: 'ليان وصلت المدرسة', body: 'تم تسجيل وصول ليان إلى المدرسة بأمان.', time: 'أمس', icon: '✓', color: '#1A9B72', unread: false },
];

export const trips = [
  { id: 'trip-101', child: 'يوسف أحمد', date: 'اليوم، 29 نوفمبر', direction: 'ذهاب', status: 'جارية', start: '06:58 ص', end: '07:35 ص', bus: 'باص 14' },
  { id: 'trip-100', child: 'ليان أحمد', date: 'اليوم، 29 نوفمبر', direction: 'ذهاب', status: 'مكتملة', start: '06:45 ص', end: '07:20 ص', bus: 'باص 08' },
  { id: 'trip-99', child: 'يوسف أحمد', date: 'أمس، 28 نوفمبر', direction: 'عودة', status: 'مكتملة', start: '01:40 م', end: '02:18 م', bus: 'باص 14' },
  { id: 'trip-98', child: 'ليان أحمد', date: 'أمس، 28 نوفمبر', direction: 'عودة', status: 'مكتملة', start: '01:30 م', end: '02:05 م', bus: 'باص 08' },
];

export const conversations = [
  { id: 'supervisor', name: 'أ. سارة علي', role: 'مشرفة باص 14', message: 'تمام، تم استلام ملاحظتك', time: '08:12 ص', unread: 2, emoji: '👩🏻' },
  { id: 'school', name: 'مدرسة النور الخاصة', role: 'إدارة المدرسة', message: 'تم اعتماد إذن الخروج', time: 'أمس', unread: 0, emoji: '🏫' },
  { id: 'supervisor-2', name: 'أ. منى سالم', role: 'مشرفة باص 08', message: 'وصلت ليان إلى المدرسة بأمان', time: 'أمس', unread: 0, emoji: '👩🏽' },
];

export const absences = [
  { id: 'a1', child: 'يوسف أحمد', date: 'الأحد، 6 ديسمبر', scope: 'رحلتا الذهاب والعودة', status: 'مجدول' },
  { id: 'a2', child: 'ليان أحمد', date: '17 نوفمبر', scope: 'رحلة الذهاب', status: 'منتهي' },
];

export const permissions = [
  { id: 'p1', child: 'يوسف أحمد', date: '3 ديسمبر · 12:30 م', type: 'خروج مع ولي الأمر', status: 'قيد المراجعة' },
  { id: 'p2', child: 'ليان أحمد', date: '25 نوفمبر · 01:00 م', type: 'خروج مبكر', status: 'معتمد' },
];

export const school = {
  name: 'مدرسة النور الخاصة', address: 'بوشر، محافظة مسقط', phone: '+968 24XX XXXX', students: 'يوسف وليان أحمد', startTime: '07:30 ص', endTime: '01:30 م',
};
