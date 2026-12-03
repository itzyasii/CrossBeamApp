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
  ],
  [
    "Sharing",
    "Compartir",
    "Compartilhamento",
    "المشاركة",
    "شیئرنگ",
    "शेयरिंग",
    "共享"
  ],
  [
    "all",
    "todos",
    "todos",
    "الكل",
    "تمام",
    "सभी",
    "全部"
  ],
  [
    "active",
    "activos",
    "ativos",
    "نشط",
    "فعال",
    "सक्रिय",
    "进行中"
  ],
  [
    "completed",
    "completados",
    "concluídos",
    "مكتمل",
    "مکمل",
    "पूर्ण",
    "已完成"
  ],
  [
    "failed",
    "fallidos",
    "com falha",
    "فشل",
    "ناکام",
    "विफल",
    "失败"
  ],
  [
    "cancelled",
    "cancelados",
    "cancelados",
    "ملغى",
    "منسوخ",
    "रद्द",
    "已取消"
  ],
  [
    "Search files or devices",
    "Buscar archivos o dispositivos",
    "Buscar arquivos ou dispositivos",
    "ابحث عن ملفات أو أجهزة",
    "فائلیں یا ڈیوائسز تلاش کریں",
    "फ़ाइलें या डिवाइस खोजें",
    "搜索文件或设备"
  ],
  [
    "Clear history",
    "Borrar historial",
    "Limpar histórico",
    "مسح السجل",
    "ہسٹری صاف کریں",
    "इतिहास साफ़ करें",
    "清除历史"
  ],
  [
    "Saved groups",
    "Grupos guardados",
    "Grupos salvos",
    "المجموعات المحفوظة",
    "محفوظ گروپس",
    "सहेजे गए समूह",
    "已保存分组"
  ],
  [
    "Reveal the pairing code to scan it from your phone.",
    "Muestra el código para escanearlo desde tu teléfono.",
    "Mostre o código para escaneá-lo com seu celular.",
    "أظهر رمز الإقران لمسحه من هاتفك.",
    "فون سے اسکین کرنے کے لیے پیئرنگ کوڈ دکھائیں۔",
    "फ़ोन से स्कैन करने के लिए पेयरिंग कोड दिखाएँ।",
    "显示配对码以便用手机扫描。"
  ],
  [
    "Pairing code hidden",
    "Código de vinculación oculto",
    "Código de pareamento oculto",
    "رمز الإقران مخفي",
    "پیئرنگ کوڈ پوشیدہ ہے",
    "पेयरिंग कोड छिपा है",
    "配对码已隐藏"
  ],
  [
    "Code unavailable",
    "Código no disponible",
    "Código indisponível",
    "الرمز غير متاح",
    "کوڈ دستیاب نہیں",
    "कोड उपलब्ध नहीं",
    "二维码不可用"
  ],
  [
    "Creating code…",
    "Creando código…",
    "Criando código…",
    "جارٍ إنشاء الرمز…",
    "کوڈ بن رہا ہے…",
    "कोड बनाया जा रहा है…",
    "正在生成二维码…"
  ],
  [
    "Creating pairing code…",
    "Creando código de vinculación…",
    "Criando código de pareamento…",
    "جارٍ إنشاء رمز الإقران…",
    "پیئرنگ کوڈ بن رہا ہے…",
    "पेयरिंग कोड बनाया जा रहा है…",
    "正在生成配对码…"
  ],
  [
    "Connect this phone to Wi-Fi.",
    "Conecta este teléfono a Wi-Fi.",
    "Conecte este celular ao Wi-Fi.",
    "صِل هذا الهاتف بشبكة Wi-Fi.",
    "اس فون کو Wi-Fi سے جوڑیں۔",
    "इस फ़ोन को Wi-Fi से जोड़ें।",
    "请将此手机连接到 Wi-Fi。"
  ],
  [
    "Connect the TV to Wi-Fi or Ethernet.",
    "Conecta el TV a Wi-Fi o Ethernet.",
    "Conecte a TV ao Wi-Fi ou Ethernet.",
    "صِل التلفاز بشبكة Wi-Fi أو Ethernet.",
    "ٹی وی کو Wi-Fi یا Ethernet سے جوڑیں۔",
    "टीवी को Wi-Fi या Ethernet से जोड़ें।",
    "请将电视连接到 Wi-Fi 或以太网。"
  ],
  [
    "Ask the sender to scan this code in CrossBeam on the same network.",
    "Pide al remitente que escanee este código con CrossBeam en la misma red.",
    "Peça ao remetente para escanear este código com o CrossBeam na mesma rede.",
    "اطلب من المرسل مسح هذا الرمز في CrossBeam على الشبكة نفسها.",
    "بھیجنے والے سے کہیں کہ اسی نیٹ ورک پر CrossBeam سے کوڈ اسکین کرے۔",
    "प्रेषक से उसी नेटवर्क पर CrossBeam में यह कोड स्कैन करने को कहें।",
    "请发送方在同一网络中使用 CrossBeam 扫描此二维码。"
  ],
  [
    "Enough space available",
    "Espacio suficiente",
    "Espaço suficiente",
    "مساحة كافية متاحة",
    "کافی جگہ دستیاب ہے",
    "पर्याप्त जगह उपलब्ध है",
    "存储空间充足"
  ],
  [
    "You may not have enough space for these files.",
    "Puede que no tengas espacio suficiente para estos archivos.",
    "Talvez não haja espaço suficiente para esses arquivos.",
    "قد لا تتوفر مساحة كافية لهذه الملفات.",
    "ان فائلوں کے لیے ممکن ہے کافی جگہ نہ ہو۔",
    "इन फ़ाइलों के लिए पर्याप्त जगह नहीं हो सकती।",
    "可能没有足够空间保存这些文件。"
  ],
  [
    "Your TV, connected.",
    "Tu TV, conectado.",
    "Sua TV, conectada.",
    "تلفازك متصل.",
    "آپ کا ٹی وی، منسلک۔",
    "आपका टीवी, कनेक्टेड।",
    "连接您的电视。"
  ],
  [
    "Receive files from nearby phones running CrossBeam.",
    "Recibe archivos de teléfonos cercanos con CrossBeam.",
    "Receba arquivos de celulares próximos com CrossBeam.",
    "استقبل الملفات من الهواتف القريبة التي تستخدم CrossBeam.",
    "قریبی فونز سے CrossBeam کے ذریعے فائلیں وصول کریں۔",
    "CrossBeam वाले पास के फ़ोन से फ़ाइलें प्राप्त करें।",
    "接收附近运行 CrossBeam 的手机发送的文件。"
  ],
  [
    "From your phone to the big screen.",
    "De tu teléfono a la pantalla grande.",
    "Do celular para a tela grande.",
    "من هاتفك إلى الشاشة الكبيرة.",
    "آپ کے فون سے بڑی اسکرین تک۔",
    "आपके फ़ोन से बड़ी स्क्रीन तक।",
    "从手机到大屏幕。"
  ],
  [
    "Beam files to your TV or another Android phone. No cloud needed.",
    "Envía archivos a tu TV u otro teléfono Android. Sin nube.",
    "Envie arquivos para sua TV ou outro celular Android. Sem nuvem.",
    "أرسل الملفات إلى التلفاز أو هاتف Android آخر دون سحابة.",
    "ٹی وی یا دوسرے Android فون پر فائلیں بھیجیں، کلاؤڈ کے بغیر۔",
    "टीवी या दूसरे Android फ़ोन पर फ़ाइलें भेजें। क्लाउड की ज़रूरत नहीं।",
    "将文件发送到电视或其他 Android 手机，无需云端。"
  ],
  [
    "Connect in seconds.",
    "Conecta en segundos.",
    "Conecte em segundos.",
    "اتصل خلال ثوانٍ.",
    "چند سیکنڈ میں جڑیں۔",
    "सेकंडों में कनेक्ट करें।",
    "秒速连接。"
  ],
  [
    "Find nearby phones and TVs, or pair using a QR code.",
    "Encuentra teléfonos y TV cercanos o vincula con un código QR.",
    "Encontre celulares e TVs próximos ou pareie por QR.",
    "اعثر على الهواتف والتلفازات القريبة أو أقرن برمز QR.",
    "قریبی فون اور ٹی وی تلاش کریں یا QR کوڈ سے جوڑیں۔",
    "आसपास के फ़ोन और टीवी खोजें या QR कोड से जोड़ें।",
    "查找附近的手机和电视，或扫描二维码配对。"
  ],
  [
    "Simple by design.",
    "Diseño sencillo.",
    "Simples por design.",
    "بساطة في التصميم.",
    "سادگی کے ساتھ۔",
    "सरल डिज़ाइन।",
    "简洁设计。"
  ],
  [
    "Navigate with your remote, without leaving your local network.",
    "Navega con el mando sin salir de tu red local.",
    "Navegue com o controle sem sair da rede local.",
    "تنقل بجهاز التحكم دون مغادرة شبكتك المحلية.",
    "اپنے ریموٹ سے مقامی نیٹ ورک پر ہی استعمال کریں۔",
    "स्थानीय नेटवर्क पर रिमोट से नेविगेट करें।",
    "使用遥控器操作，无需离开本地网络。"
  ],
  [
    "Ready, even when you’re away.",
    "Listo, incluso cuando no estás.",
    "Pronto, mesmo quando você não está.",
    "جاهز حتى عندما تكون بعيدًا.",
    "آپ کی غیر موجودگی میں بھی تیار۔",
    "आप दूर हों तब भी तैयार।",
    "即使您不在，也随时就绪。"
  ],
  [
    "Receive files while using other apps on this TV. Optional, and you can turn it off in Settings.",
    "Recibe archivos mientras usas otras apps del TV. Puedes desactivarlo en Ajustes.",
    "Receba arquivos enquanto usa outros apps na TV. Opcional, desative em Configurações.",
    "استقبل الملفات أثناء استخدام تطبيقات أخرى. خيار يمكنك إيقافه في الإعدادات.",
    "ٹی وی پر دوسری ایپس استعمال کرتے ہوئے فائلیں وصول کریں۔ ترتیبات سے بند کر سکتے ہیں۔",
    "टीवी पर अन्य ऐप इस्तेमाल करते हुए फ़ाइलें प्राप्त करें। सेटिंग्स में बंद कर सकते हैं।",
    "使用电视上的其他应用时也能接收文件，可在设置中关闭。"
  ],
  [
    "Phone to TV",
    "Teléfono a TV",
    "Celular para TV",
    "من الهاتف إلى التلفاز",
    "فون سے ٹی وی",
    "फ़ोन से टीवी",
    "手机到电视"
  ],
  [
    "Phone to phone",
    "Teléfono a teléfono",
    "Celular para celular",
    "من هاتف إلى هاتف",
    "فون سے فون",
    "फ़ोन से फ़ोन",
    "手机到手机"
  ],
  [
    "Scan to pair",
    "Escanea para vincular",
    "Escaneie para parear",
    "امسح للإقران",
    "جوڑنے کے لیے اسکین کریں",
    "जोड़ने के लिए स्कैन करें",
    "扫码配对"
  ],
  [
    "Pair from your phone",
    "Vincula desde tu teléfono",
    "Pareie pelo celular",
    "أقرن من هاتفك",
    "فون سے جوڑیں",
    "फ़ोन से जोड़ें",
    "通过手机配对"
  ],
  [
    "Stay discoverable",
    "Mantente visible",
    "Mantenha-se visível",
    "ابقَ قابلاً للاكتشاف",
    "دریافت کے لیے دستیاب رہیں",
    "खोज के लिए उपलब्ध रहें",
    "保持可发现"
  ],
  [
    "Transfer notifications",
    "Notificaciones de transferencias",
    "Notificações de transferências",
    "إشعارات النقل",
    "منتقلی کی اطلاعات",
    "ट्रांसफ़र सूचनाएँ",
    "传输通知"
  ],
  [
    "File transfer",
    "Transferencia de archivos",
    "Transferência de arquivos",
    "نقل الملفات",
    "فائل منتقلی",
    "फ़ाइल ट्रांसफ़र",
    "文件传输"
  ],
  [
    "Device discovery / QR pairing",
    "Detección / vinculación QR",
    "Descoberta / pareamento QR",
    "اكتشاف الأجهزة / إقران QR",
    "ڈیوائس دریافت / QR پیئرنگ",
    "डिवाइस खोज / QR पेयरिंग",
    "设备发现 / 二维码配对"
  ],
  [
    "UI / navigation",
    "Interfaz / navegación",
    "Interface / navegação",
    "الواجهة / التنقل",
    "انٹرفیس / نیویگیشن",
    "इंटरफ़ेस / नेविगेशन",
    "界面 / 导航"
  ],
  [
    "Crash / performance",
    "Fallo / rendimiento",
    "Falha / desempenho",
    "تعطل / أداء",
    "کریش / کارکردگی",
    "क्रैश / प्रदर्शन",
    "崩溃 / 性能"
  ],
  [
    "Other",
    "Otro",
    "Outro",
    "أخرى",
    "دیگر",
    "अन्य",
    "其他"
  ],
  [
    "Opening…",
    "Abriendo…",
    "Abrindo…",
    "جارٍ الفتح…",
    "کھل رہا ہے…",
    "खोल रहा है…",
    "正在打开…"
  ],
  [
    "Scan with your phone to open a prepared email.",
    "Escanea con tu teléfono para abrir un correo preparado.",
    "Escaneie com o celular para abrir um e-mail preparado.",
    "امسح بهاتفك لفتح بريد إلكتروني جاهز.",
    "تیار ای میل کھولنے کے لیے فون سے اسکین کریں۔",
    "तैयार ईमेल खोलने के लिए फ़ोन से स्कैन करें।",
    "用手机扫描以打开预填邮件。"
  ],
  [
    "Nearby device",
    "Dispositivo cercano",
    "Dispositivo próximo",
    "جهاز قريب",
    "قریبی ڈیوائس",
    "पास का डिवाइस",
    "附近设备"
  ],
  [
    "Transfer results",
    "Resultados de transferencias",
    "Resultados de transferências",
    "نتائج النقل",
    "منتقلی کے نتائج",
    "ट्रांसफ़र परिणाम",
    "传输结果"
  ],
  [
    "Reject",
    "Rechazar",
    "Recusar",
    "رفض",
    "مسترد کریں",
    "अस्वीकार करें",
    "拒绝"
  ],
  [
    "Transfer failed",
    "Transferencia fallida",
    "Transferência falhou",
    "فشل النقل",
    "منتقلی ناکام",
    "ट्रांसफ़र विफल",
    "传输失败"
  ],
  [
    "Transfer cancelled",
    "Transferencia cancelada",
    "Transferência cancelada",
    "تم إلغاء النقل",
    "منتقلی منسوخ",
    "ट्रांसफ़र रद्द",
    "传输已取消"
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
