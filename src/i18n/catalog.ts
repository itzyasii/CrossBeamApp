export const LANGUAGES = [
  { id: "system", name: "System language" }, { id: "en", name: "English" },
  { id: "ur", name: "اردو" }, { id: "hi", name: "हिन्दी" },
  { id: "ar", name: "العربية" }, { id: "es", name: "Español" },
  { id: "pt-BR", name: "Português (Brasil)" }, { id: "zh-Hans", name: "简体中文" },
] as const;
export type LanguagePreference = typeof LANGUAGES[number]["id"];
export type Language = Exclude<LanguagePreference, "system">;
const columns = ["es", "pt-BR", "ar", "ur", "hi", "zh-Hans"] as const;
const rows: readonly (readonly string[])[] = [
  [
    "Home",
    "Inicio",
    "Início",
    "الرئيسية",
    "ہوم",
    "होम",
    "首页"
  ],
  [
    "Devices",
    "Dispositivos",
    "Dispositivos",
    "الأجهزة",
    "ڈیوائسز",
    "डिवाइस",
    "设备"
  ],
  [
    "History",
    "Historial",
    "Histórico",
    "السجل",
    "ہسٹری",
    "इतिहास",
    "历史"
  ],
  [
    "Settings",
    "Ajustes",
    "Configurações",
    "الإعدادات",
    "ترتیبات",
    "सेटिंग्स",
    "设置"
  ],
  [
    "Report a bug",
    "Informar de un error",
    "Relatar um erro",
    "الإبلاغ عن خطأ",
    "خرابی رپورٹ کریں",
    "बग रिपोर्ट करें",
    "报告问题"
  ],
  [
    "About",
    "Acerca de",
    "Sobre",
    "حول التطبيق",
    "تعارف",
    "परिचय",
    "关于"
  ],
  [
    "Language",
    "Idioma",
    "Idioma",
    "اللغة",
    "زبان",
    "भाषा",
    "语言"
  ],
  [
    "System language",
    "Idioma del sistema",
    "Idioma do sistema",
    "لغة النظام",
    "سسٹم کی زبان",
    "सिस्टम की भाषा",
    "系统语言"
  ],
  [
    "Choose your app language.",
    "Elige el idioma de la aplicación.",
    "Escolha o idioma do aplicativo.",
    "اختر لغة التطبيق.",
    "ایپ کی زبان منتخب کریں۔",
    "ऐप की भाषा चुनें।",
    "选择应用语言。"
  ],
  [
    "Receive on this TV",
    "Recibir en este TV",
    "Receber nesta TV",
    "استقبال على هذا التلفاز",
    "اس ٹی وی پر وصول کریں",
    "इस टीवी पर प्राप्त करें",
    "在此电视上接收"
  ],
  [
    "Pair with this TV",
    "Vincular con este TV",
    "Parear com esta TV",
    "إقران بهذا التلفاز",
    "اس ٹی وی سے جوڑیں",
    "इस टीवी से जोड़ें",
    "与此电视配对"
  ],
  [
    "Scan this code with CrossBeam on your phone.",
    "Escanea este código con CrossBeam en tu teléfono.",
    "Escaneie este código com o CrossBeam no celular.",
    "امسح هذا الرمز باستخدام CrossBeam على هاتفك.",
    "فون پر CrossBeam سے یہ کوڈ اسکین کریں۔",
    "अपने फ़ोन पर CrossBeam से यह कोड स्कैन करें।",
    "使用手机上的 CrossBeam 扫描此二维码。"
  ],
  [
    "Use the same local network on both devices.",
    "Usa la misma red local en ambos dispositivos.",
    "Use a mesma rede local nos dois dispositivos.",
    "استخدم الشبكة المحلية نفسها على الجهازين.",
    "دونوں ڈیوائسز پر ایک ہی مقامی نیٹ ورک استعمال کریں۔",
    "दोनों डिवाइस पर एक ही स्थानीय नेटवर्क इस्तेमाल करें।",
    "请将两台设备连接到同一本地网络。"
  ],
  [
    "Ready to scan",
    "Listo para escanear",
    "Pronto para escanear",
    "جاهز للمسح",
    "اسکین کے لیے تیار",
    "स्कैन के लिए तैयार",
    "可以扫描"
  ],
  [
    "Ready to receive",
    "Listo para recibir",
    "Pronto para receber",
    "جاهز للاستقبال",
    "وصولی کے لیے تیار",
    "प्राप्त करने के लिए तैयार",
    "准备接收"
  ],
  [
    "Recent files",
    "Archivos recientes",
    "Arquivos recentes",
    "الملفات الأخيرة",
    "حالیہ فائلیں",
    "हाल की फ़ाइलें",
    "最近文件"
  ],
  [
    "Hide code",
    "Ocultar código",
    "Ocultar código",
    "إخفاء الرمز",
    "کوڈ چھپائیں",
    "कोड छिपाएँ",
    "隐藏二维码"
  ],
  [
    "Show code",
    "Mostrar código",
    "Mostrar código",
    "إظهار الرمز",
    "کوڈ دکھائیں",
    "कोड दिखाएँ",
    "显示二维码"
  ],
  [
    "Code hidden",
    "Código oculto",
    "Código oculto",
    "الرمز مخفي",
    "کوڈ پوشیدہ ہے",
    "कोड छिपा है",
    "二维码已隐藏"
  ],
  [
    "Pairing code",
    "Código de vinculación",
    "Código de pareamento",
    "رمز الإقران",
    "پیئرنگ کوڈ",
    "पेयरिंग कोड",
    "配对码"
  ],
  [
    "Nearby",
    "Cercanos",
    "Próximos",
    "بالقرب",
    "قریبی",
    "आसपास",
    "附近"
  ],
  [
    "Saved",
    "Guardados",
    "Salvos",
    "المحفوظة",
    "محفوظ",
    "सहेजे गए",
    "已保存"
  ],
  [
    "Search nearby",
    "Buscar cerca",
    "Buscar próximos",
    "البحث عن أجهزة قريبة",
    "قریبی ڈیوائسز تلاش کریں",
    "आसपास खोजें",
    "搜索附近设备"
  ],
  [
    "Send",
    "Enviar",
    "Enviar",
    "إرسال",
    "بھیجیں",
    "भेजें",
    "发送"
  ],
  [
    "Receive files",
    "Recibir archivos",
    "Receber arquivos",
    "استقبال الملفات",
    "فائلیں وصول کریں",
    "फ़ाइलें प्राप्त करें",
    "接收文件"
  ],
  [
    "Save",
    "Guardar",
    "Salvar",
    "حفظ",
    "محفوظ کریں",
    "सहेजें",
    "保存"
  ],
  [
    "Remove",
    "Eliminar",
    "Remover",
    "إزالة",
    "ہٹائیں",
    "हटाएँ",
    "移除"
  ],
  [
    "Open",
    "Abrir",
    "Abrir",
    "فتح",
    "کھولیں",
    "खोलें",
    "打开"
  ],
  [
    "Open folder",
    "Abrir carpeta",
    "Abrir pasta",
    "فتح المجلد",
    "فولڈر کھولیں",
    "फ़ोल्डर खोलें",
    "打开文件夹"
  ],
  [
    "Accept",
    "Aceptar",
    "Aceitar",
    "قبول",
    "قبول کریں",
    "स्वीकार करें",
    "接受"
  ],
  [
    "Decline",
    "Rechazar",
    "Recusar",
    "رفض",
    "مسترد کریں",
    "अस्वीकार करें",
    "拒绝"
  ],
  [
    "Accept & always allow",
    "Aceptar y permitir siempre",
    "Aceitar e sempre permitir",
    "قبول والسماح دائمًا",
    "قبول کریں اور ہمیشہ اجازت دیں",
    "स्वीकार करें और हमेशा अनुमति दें",
    "接受并始终允许"
  ],
  [
    "Files for you",
    "Archivos para ti",
    "Arquivos para você",
    "ملفات لك",
    "آپ کے لیے فائلیں",
    "आपके लिए फ़ाइलें",
    "收到文件请求"
  ],
  [
    "Check the sender before accepting",
    "Comprueba el remitente antes de aceptar",
    "Confira o remetente antes de aceitar",
    "تحقق من المرسل قبل القبول",
    "قبول کرنے سے پہلے بھیجنے والا چیک کریں",
    "स्वीकार करने से पहले प्रेषक जाँचें",
    "接受前请确认发送者"
  ],
  [
    "Cancel",
    "Cancelar",
    "Cancelar",
    "إلغاء",
    "منسوخ کریں",
    "रद्द करें",
    "取消"
  ],
  [
    "Back",
    "Atrás",
    "Voltar",
    "رجوع",
    "واپس",
    "वापस",
    "返回"
  ],
  [
    "Next",
    "Siguiente",
    "Avançar",
    "التالي",
    "اگلا",
    "आगे",
    "下一步"
  ],
  [
    "Skip",
    "Omitir",
    "Pular",
    "تخطي",
    "چھوڑیں",
    "छोड़ें",
    "跳过"
  ],
  [
    "Done",
    "Listo",
    "Concluído",
    "تم",
    "مکمل",
    "हो गया",
    "完成"
  ],
  [
    "Try again",
    "Reintentar",
    "Tentar novamente",
    "حاول مجددًا",
    "دوبارہ کوشش کریں",
    "फिर कोशिश करें",
    "重试"
  ],
  [
    "Theme",
    "Tema",
    "Tema",
    "المظهر",
    "تھیم",
    "थीम",
    "主题"
  ],
  [
    "Light",
    "Claro",
    "Claro",
    "فاتح",
    "روشن",
    "हल्का",
    "浅色"
  ],
  [
    "Dark",
    "Oscuro",
    "Escuro",
    "داكن",
    "گہرا",
    "गहरा",
    "深色"
  ],
  [
    "System",
    "Sistema",
    "Sistema",
    "النظام",
    "سسٹم",
    "सिस्टम",
    "系统"
  ],
  [
    "APPEARANCE",
    "APARIENCIA",
    "APARÊNCIA",
    "المظهر",
    "ظاہری شکل",
    "रूप",
    "外观"
  ],
  [
    "Always Ready",
    "Siempre listo",
    "Sempre pronto",
    "جاهز دائمًا",
    "ہمیشہ تیار",
    "हमेशा तैयार",
    "始终就绪"
  ],
  [
    "Always Ready · Active",
    "Siempre listo · Activo",
    "Sempre pronto · Ativo",
    "جاهز دائمًا · نشط",
    "ہمیشہ تیار · فعال",
    "हमेशा तैयार · सक्रिय",
    "始终就绪 · 已启用"
  ],
  [
    "Trusted senders",
    "Remitentes de confianza",
    "Remetentes confiáveis",
    "المرسلون الموثوقون",
    "قابل اعتماد بھیجنے والے",
    "विश्वसनीय प्रेषक",
    "可信发送者"
  ],
  [
    "Privacy Policy",
    "Política de privacidad",
    "Política de privacidade",
    "سياسة الخصوصية",
    "رازداری کی پالیسی",
    "गोपनीयता नीति",
    "隐私政策"
  ],
  [
    "Terms of Service",
    "Términos del servicio",
    "Termos de serviço",
    "شروط الخدمة",
    "سروس کی شرائط",
    "सेवा की शर्तें",
    "服务条款"
  ],
  [
    "About CrossBeam",
    "Acerca de CrossBeam",
    "Sobre o CrossBeam",
    "حول CrossBeam",
    "CrossBeam کا تعارف",
    "CrossBeam के बारे में",
    "关于 CrossBeam"
  ],
  [
    "Open email app",
    "Abrir correo",
    "Abrir aplicativo de e-mail",
    "فتح تطبيق البريد",
    "ای میل ایپ کھولیں",
    "ईमेल ऐप खोलें",
    "打开邮件应用"
  ],
  [
    "Choose the type of problem you experienced.",
    "Elige el tipo de problema que has tenido.",
    "Escolha o tipo de problema encontrado.",
    "اختر نوع المشكلة التي واجهتها.",
    "پیش آنے والی خرابی کی قسم منتخب کریں۔",
    "समस्या का प्रकार चुनें।",
    "请选择遇到的问题类型。"
  ],
  [
    "No new devices nearby",
    "No hay nuevos dispositivos cerca",
    "Nenhum novo dispositivo próximo",
    "لا توجد أجهزة جديدة قريبة",
    "قریب کوئی نئی ڈیوائس نہیں",
    "आसपास कोई नया डिवाइस नहीं",
    "附近没有新设备"
  ],
  [
    "Find and manage devices on your network.",
    "Encuentra y administra dispositivos de tu red.",
    "Encontre e gerencie dispositivos na rede.",
    "ابحث عن الأجهزة على شبكتك وأدرها.",
    "اپنے نیٹ ورک کی ڈیوائسز تلاش اور منظم کریں۔",
    "अपने नेटवर्क के डिवाइस खोजें और प्रबंधित करें।",
    "查找并管理网络中的设备。"
  ],
  [
    "Manage sharing and preferences on this TV.",
    "Gestiona el uso compartido y los ajustes del TV.",
    "Gerencie o compartilhamento e as preferências da TV.",
    "أدر المشاركة والتفضيلات على هذا التلفاز.",
    "اس ٹی وی کی شیئرنگ اور ترجیحات منظم کریں۔",
    "इस टीवी पर शेयरिंग और प्राथमिकताएँ प्रबंधित करें।",
    "管理此电视的共享和偏好设置。"
  ],
  [
    "Make CrossBeam work your way.",
    "Personaliza CrossBeam a tu gusto.",
    "Personalize o CrossBeam do seu jeito.",
    "خصص CrossBeam كما تريد.",
    "CrossBeam کو اپنی پسند کے مطابق بنائیں۔",
    "CrossBeam को अपने तरीके से चलाएँ।",
    "按您的喜好使用 CrossBeam。"
  ],
  [
    "Receiving files",
    "Recibiendo archivos",
    "Recebendo arquivos",
    "جارٍ استقبال الملفات",
    "فائلیں وصول ہو رہی ہیں",
    "फ़ाइलें प्राप्त हो रही हैं",
    "正在接收文件"
  ],
  [
    "Available to nearby devices",
    "Disponible para dispositivos cercanos",
    "Disponível para dispositivos próximos",
    "متاح للأجهزة القريبة",
    "قریبی ڈیوائسز کے لیے دستیاب",
    "आसपास के डिवाइस के लिए उपलब्ध",
    "附近设备可连接"
  ],
  [
    "Files received",
    "Archivos recibidos",
    "Arquivos recebidos",
    "تم استقبال الملفات",
    "فائلیں وصول ہو گئیں",
    "फ़ाइलें प्राप्त हुईं",
    "文件已接收"
  ],
  [
    "Open CrossBeam to view History",
    "Abre CrossBeam para ver el historial",
    "Abra o CrossBeam para ver o histórico",
    "افتح CrossBeam لعرض السجل",
    "ہسٹری دیکھنے کے لیے CrossBeam کھولیں",
    "इतिहास देखने के लिए CrossBeam खोलें",
    "打开 CrossBeam 查看历史"
  ],
  [
    "Incoming transfer",
    "Transferencia entrante",
    "Transferência recebida",
    "نقل وارد",
    "آنے والی منتقلی",
    "आने वाला ट्रांसफ़र",
    "传入传输"
  ],
  [
    "Waiting for approval",
    "Esperando aprobación",
    "Aguardando aprovação",
    "بانتظار الموافقة",
    "منظوری کا انتظار",
    "स्वीकृति की प्रतीक्षा",
    "等待批准"
  ]
];
const catalog = new Map(rows.map(row => [row[0], row]));
export function resolveLanguage(locale: string): Language {
  const normalized = locale.replace(/_/g, "-").toLowerCase();
  const base = normalized.split("-")[0];
  if (base === "pt") return "pt-BR";
  if (base === "zh" && !/hant|-(tw|hk|mo)(-|$)/.test(normalized)) return "zh-Hans";
  if (base === "ur" || base === "hi" || base === "ar" || base === "es") return base;
  return "en";
}
export function normalizePreference(value: unknown): LanguagePreference {
  return LANGUAGES.some(item => item.id === value) ? value as LanguagePreference : "system";
}
export function translate(language: Language, source: string): string {
  if (language === "en") return source;
  const row = catalog.get(source) ?? catalog.get(source === source.toUpperCase() ? source.charAt(0) + source.slice(1).toLowerCase() : source);
  const index = columns.indexOf(language);
  return index < 0 ? source : row?.[index + 1] || source;
}
export const isRtl = (language: Language) => language === "ar" || language === "ur";
