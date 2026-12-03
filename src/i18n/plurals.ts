/** Integer file quantities, with locale-specific grammatical forms.
 * Keep complete phrases rather than suffixing an English noun.
 * For categories that share a form, use the locale's other form.
 */
export type PluralForms = Readonly<Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }>;
export const FILE_PLURALS: Readonly<Record<string, PluralForms>> = {
  "en": {
    "one": "{count} file",
    "other": "{count} files"
  },
  "ur": {
    "one": "{count} فائل",
    "other": "{count} فائلیں"
  },
  "hi": {
    "one": "{count} फ़ाइल",
    "other": "{count} फ़ाइलें"
  },
  "ar": {
    "zero": "{count} ملف",
    "one": "ملف واحد ({count})",
    "two": "ملفان ({count})",
    "few": "{count} ملفات",
    "many": "{count} ملفًا",
    "other": "{count} ملف"
  },
  "es": {
    "one": "{count} archivo",
    "other": "{count} archivos"
  },
  "pt-BR": {
    "one": "{count} arquivo",
    "other": "{count} arquivos"
  },
  "zh-Hans": {
    "other": "{count} 个文件"
  },
  "bn": {
    "other": "{count}টি ফাইল"
  },
  "id": {
    "other": "{count} file"
  },
  "vi": {
    "other": "{count} tệp"
  },
  "fil": {
    "one": "{count} file",
    "other": "{count} file"
  },
  "th": {
    "other": "{count} ไฟล์"
  },
  "de": {
    "one": "{count} Datei",
    "other": "{count} Dateien"
  },
  "fr": {
    "one": "{count} fichier",
    "other": "{count} fichiers"
  },
  "it": {
    "one": "{count} file",
    "other": "{count} file"
  },
  "ta": {
    "one": "{count} கோப்பு",
    "other": "{count} கோப்புகள்"
  },
  "te": {
    "one": "{count} ఫైల్",
    "other": "{count} ఫైళ్లు"
  },
  "mr": {
    "one": "{count} फाइल",
    "other": "{count} फाइल्स"
  },
  "gu": {
    "one": "{count} ફાઇલ",
    "other": "{count} ફાઇલો"
  },
  "ml": {
    "one": "{count} ഫയൽ",
    "other": "{count} ഫയലുകൾ"
  },
  "kn": {
    "one": "{count} ಫೈಲ್",
    "other": "{count} ಫೈಲ್‌ಗಳು"
  },
  "ne": {
    "one": "{count} फाइल",
    "other": "{count} फाइलहरू"
  },
  "si": {
    "one": "ගොනුව {count}",
    "other": "ගොනු {count}"
  },
  "ps": {
    "one": "{count} فایل",
    "other": "{count} فایلونه"
  },
  "pa-Arab": {
    "one": "{count} فائل",
    "other": "{count} فائلاں"
  },
  "pa-Guru": {
    "one": "{count} ਫ਼ਾਈਲ",
    "other": "{count} ਫ਼ਾਈਲਾਂ"
  },
  "ms": {
    "other": "{count} fail"
  },
  "my": {
    "other": "ဖိုင် {count} ခု"
  },
  "km": {
    "other": "ឯកសារ {count}"
  },
  "lo": {
    "other": "{count} ໄຟລ໌"
  },
  "es-ES": {
    "one": "{count} archivo",
    "other": "{count} archivos"
  },
  "es-419": {
    "one": "{count} archivo",
    "other": "{count} archivos"
  },
  "pl": {
    "one": "{count} plik",
    "few": "{count} pliki",
    "many": "{count} plików",
    "other": "{count} pliku"
  },
  "ro": {
    "one": "{count} fișier",
    "few": "{count} fișiere",
    "other": "{count} de fișiere"
  },
  "nl": {
    "one": "{count} bestand",
    "other": "{count} bestanden"
  },
  "pt-PT": {
    "one": "{count} ficheiro",
    "other": "{count} ficheiros"
  },
  "cs": {
    "one": "{count} soubor",
    "few": "{count} soubory",
    "many": "{count} souboru",
    "other": "{count} souborů"
  },
  "el": {
    "one": "{count} αρχείο",
    "other": "{count} αρχεία"
  },
  "sv": {
    "one": "{count} fil",
    "other": "{count} filer"
  },
  "hu": {
    "one": "{count} fájl",
    "other": "{count} fájl"
  },
  "ja": {
    "other": "{count} 個のファイル"
  },
  "ko": {
    "other": "파일 {count}개"
  },
  "tr": {
    "one": "{count} dosya",
    "other": "{count} dosya"
  },
  "ru": {
    "one": "{count} файл",
    "few": "{count} файла",
    "many": "{count} файлов",
    "other": "{count} файла"
  },
  "uk": {
    "one": "{count} файл",
    "few": "{count} файли",
    "many": "{count} файлів",
    "other": "{count} файлу"
  },
  "fa": {
    "one": "{count} فایل",
    "other": "{count} فایل"
  },
  "zh-Hant": {
    "other": "{count} 個檔案"
  }
};

export const QUANTITY_PLURALS: Readonly<Record<string, Readonly<Record<string, PluralForms>>>> = {
  "en": {
    "items": {
      "one": "{count} item ready",
      "other": "{count} items ready"
    },
    "found": {
      "other": "{count} found"
    },
    "saved": {
      "other": "{count} saved"
    },
    "active": {
      "one": "{count} active transfer",
      "other": "{count} active transfers"
    },
    "seconds": {
      "other": "{count} sec"
    }
  },
  "ur": {
    "items": {
      "one": "{count} آئٹم تیار ہے",
      "other": "{count} آئٹمز تیار ہیں"
    },
    "found": {
      "other": "{count} ملے"
    },
    "saved": {
      "other": "{count} محفوظ"
    },
    "active": {
      "one": "{count} فعال منتقلی",
      "other": "{count} فعال منتقلیاں"
    },
    "seconds": {
      "other": "{count} سیکنڈ"
    }
  },
  "hi": {
    "items": {
      "one": "{count} आइटम तैयार है",
      "other": "{count} आइटम तैयार हैं"
    },
    "found": {
      "other": "{count} मिले"
    },
    "saved": {
      "other": "{count} सहेजे गए"
    },
    "active": {
      "one": "{count} सक्रिय ट्रांसफ़र",
      "other": "{count} सक्रिय ट्रांसफ़र"
    },
    "seconds": {
      "other": "{count} सेकंड"
    }
  },
  "ar": {
    "items": {
      "one": "عنصر واحد جاهز ({count})",
      "other": "العناصر الجاهزة: {count}"
    },
    "found": {
      "other": "تم العثور على {count}"
    },
    "saved": {
      "other": "المحفوظة: {count}"
    },
    "active": {
      "one": "عملية نقل نشطة واحدة ({count})",
      "other": "عمليات النقل النشطة: {count}"
    },
    "seconds": {
      "other": "{count} ث"
    }
  },
  "es": {
    "items": {
      "one": "{count} elemento listo",
      "other": "{count} elementos listos"
    },
    "found": {
      "other": "{count} encontrados"
    },
    "saved": {
      "other": "{count} guardados"
    },
    "active": {
      "one": "{count} transferencia activa",
      "other": "{count} transferencias activas"
    },
    "seconds": {
      "other": "{count} s"
    }
  },
  "pt-BR": {
    "items": {
      "one": "{count} item pronto",
      "other": "{count} itens prontos"
    },
    "found": {
      "other": "{count} encontrados"
    },
    "saved": {
      "other": "{count} salvos"
    },
    "active": {
      "one": "{count} transferência ativa",
      "other": "{count} transferências ativas"
    },
    "seconds": {
      "other": "{count} s"
    }
  },
  "zh-Hans": {
    "items": {
      "one": "{count} 个项目已就绪",
      "other": "{count} 个项目已就绪"
    },
    "found": {
      "other": "找到 {count} 个"
    },
    "saved": {
      "other": "已保存 {count} 个"
    },
    "active": {
      "one": "{count} 个正在进行的传输",
      "other": "{count} 个正在进行的传输"
    },
    "seconds": {
      "other": "{count} 秒"
    }
  },
  "bn": {
    "items": {
      "one": "প্রস্তুত: {count}টি",
      "other": "প্রস্তুত: {count}টি"
    },
    "found": {
      "other": "পাওয়া গেছে {count}টি"
    },
    "saved": {
      "other": "সংরক্ষিত {count}টি"
    },
    "active": {
      "one": "চলমান স্থানান্তর: {count}টি",
      "other": "চলমান স্থানান্তর: {count}টি"
    },
    "seconds": {
      "other": "{count} সে"
    }
  },
  "id": {
    "items": {
      "one": "{count} item siap",
      "other": "{count} item siap"
    },
    "found": {
      "other": "{count} ditemukan"
    },
    "saved": {
      "other": "{count} tersimpan"
    },
    "active": {
      "one": "{count} transfer aktif",
      "other": "{count} transfer aktif"
    },
    "seconds": {
      "other": "{count} dtk"
    }
  },
  "vi": {
    "items": {
      "one": "{count} mục sẵn sàng",
      "other": "{count} mục sẵn sàng"
    },
    "found": {
      "other": "Tìm thấy {count}"
    },
    "saved": {
      "other": "Đã lưu {count}"
    },
    "active": {
      "one": "{count} lượt truyền đang hoạt động",
      "other": "{count} lượt truyền đang hoạt động"
    },
    "seconds": {
      "other": "{count} giây"
    }
  },
  "fil": {
    "items": {
      "one": "{count} item ang handa",
      "other": "{count} item ang handa"
    },
    "found": {
      "other": "{count} ang nakita"
    },
    "saved": {
      "other": "{count} ang naka-save"
    },
    "active": {
      "one": "{count} aktibong paglilipat",
      "other": "{count} aktibong paglilipat"
    },
    "seconds": {
      "other": "{count} seg"
    }
  },
  "th": {
    "items": {
      "one": "พร้อม {count} รายการ",
      "other": "พร้อม {count} รายการ"
    },
    "found": {
      "other": "พบ {count} รายการ"
    },
    "saved": {
      "other": "บันทึกแล้ว {count} รายการ"
    },
    "active": {
      "one": "กำลังโอน {count} รายการ",
      "other": "กำลังโอน {count} รายการ"
    },
    "seconds": {
      "other": "{count} วิ"
    }
  },
  "de": {
    "items": {
      "one": "{count} Element bereit",
      "other": "{count} Elemente bereit"
    },
    "found": {
      "other": "{count} gefunden"
    },
    "saved": {
      "other": "{count} gespeichert"
    },
    "active": {
      "one": "{count} aktive Übertragung",
      "other": "{count} aktive Übertragungen"
    },
    "seconds": {
      "other": "{count} Sek."
    }
  },
  "fr": {
    "items": {
      "one": "{count} élément prêt",
      "other": "{count} éléments prêts"
    },
    "found": {
      "other": "{count} trouvés"
    },
    "saved": {
      "other": "{count} enregistrés"
    },
    "active": {
      "one": "{count} transfert actif",
      "other": "{count} transferts actifs"
    },
    "seconds": {
      "other": "{count} s"
    }
  },
  "it": {
    "items": {
      "one": "{count} elemento pronto",
      "other": "{count} elementi pronti"
    },
    "found": {
      "other": "{count} trovati"
    },
    "saved": {
      "other": "{count} salvati"
    },
    "active": {
      "one": "{count} trasferimento attivo",
      "other": "{count} trasferimenti attivi"
    },
    "seconds": {
      "other": "{count} s"
    }
  },
  "ta": {
    "items": {
      "one": "{count} உருப்படி தயார்",
      "other": "{count} உருப்படிகள் தயார்"
    },
    "found": {
      "other": "{count} கண்டறியப்பட்டன"
    },
    "saved": {
      "other": "{count} சேமிக்கப்பட்டன"
    },
    "active": {
      "one": "செயலில் உள்ள பரிமாற்றம்: {count}",
      "other": "செயலில் உள்ள பரிமாற்றங்கள்: {count}"
    },
    "seconds": {
      "other": "{count} வி"
    }
  },
  "te": {
    "items": {
      "one": "{count} అంశం సిద్ధం",
      "other": "{count} అంశాలు సిద్ధం"
    },
    "found": {
      "other": "{count} కనుగొనబడ్డాయి"
    },
    "saved": {
      "other": "{count} సేవ్ చేయబడ్డాయి"
    },
    "active": {
      "one": "సక్రియ బదిలీ: {count}",
      "other": "సక్రియ బదిలీలు: {count}"
    },
    "seconds": {
      "other": "{count} సె"
    }
  },
  "mr": {
    "items": {
      "one": "{count} आयटम तयार",
      "other": "{count} आयटम तयार"
    },
    "found": {
      "other": "{count} सापडले"
    },
    "saved": {
      "other": "{count} जतन केले"
    },
    "active": {
      "one": "सक्रिय हस्तांतरण: {count}",
      "other": "सक्रिय हस्तांतरणे: {count}"
    },
    "seconds": {
      "other": "{count} सेकंद"
    }
  },
  "gu": {
    "items": {
      "one": "{count} આઇટમ તૈયાર",
      "other": "{count} આઇટમ તૈયાર"
    },
    "found": {
      "other": "{count} મળ્યાં"
    },
    "saved": {
      "other": "{count} સાચવ્યાં"
    },
    "active": {
      "one": "સક્રિય ટ્રાન્સફર: {count}",
      "other": "સક્રિય ટ્રાન્સફર: {count}"
    },
    "seconds": {
      "other": "{count} સેકન્ડ"
    }
  },
  "ml": {
    "items": {
      "one": "{count} ഇനം തയ്യാർ",
      "other": "{count} ഇനങ്ങൾ തയ്യാർ"
    },
    "found": {
      "other": "{count} കണ്ടെത്തി"
    },
    "saved": {
      "other": "{count} സംരക്ഷിച്ചു"
    },
    "active": {
      "one": "സജീവ കൈമാറ്റം: {count}",
      "other": "സജീവ കൈമാറ്റങ്ങൾ: {count}"
    },
    "seconds": {
      "other": "{count} സെ"
    }
  },
  "kn": {
    "items": {
      "one": "{count} ಐಟಂ ಸಿದ್ಧ",
      "other": "{count} ಐಟಂಗಳು ಸಿದ್ಧ"
    },
    "found": {
      "other": "{count} ಕಂಡುಬಂದವು"
    },
    "saved": {
      "other": "{count} ಉಳಿಸಲಾಗಿದೆ"
    },
    "active": {
      "one": "ಸಕ್ರಿಯ ವರ್ಗಾವಣೆ: {count}",
      "other": "ಸಕ್ರಿಯ ವರ್ಗಾವಣೆಗಳು: {count}"
    },
    "seconds": {
      "other": "{count} ಸೆ"
    }
  },
  "ne": {
    "items": {
      "one": "{count} वस्तु तयार",
      "other": "{count} वस्तुहरू तयार"
    },
    "found": {
      "other": "{count} भेटिए"
    },
    "saved": {
      "other": "{count} सुरक्षित"
    },
    "active": {
      "one": "सक्रिय स्थानान्तरण: {count}",
      "other": "सक्रिय स्थानान्तरण: {count}"
    },
    "seconds": {
      "other": "{count} सेकेन्ड"
    }
  },
  "si": {
    "items": {
      "one": "අයිතම {count}ක් සූදානම්",
      "other": "අයිතම {count}ක් සූදානම්"
    },
    "found": {
      "other": "{count}ක් හමු විය"
    },
    "saved": {
      "other": "{count}ක් සුරකින ලදී"
    },
    "active": {
      "one": "සක්‍රිය මාරු: {count}",
      "other": "සක්‍රිය මාරු: {count}"
    },
    "seconds": {
      "other": "තත් {count}"
    }
  },
  "ps": {
    "items": {
      "one": "{count} توکی چمتو",
      "other": "{count} توکي چمتو"
    },
    "found": {
      "other": "{count} وموندل شول"
    },
    "saved": {
      "other": "{count} خوندي شوي"
    },
    "active": {
      "one": "فعال لېږد: {count}",
      "other": "فعال لېږدونه: {count}"
    },
    "seconds": {
      "other": "{count} ثانیې"
    }
  },
  "pa-Arab": {
    "items": {
      "one": "{count} چیز تیار",
      "other": "{count} چیزاں تیار"
    },
    "found": {
      "other": "{count} لبھے"
    },
    "saved": {
      "other": "{count} محفوظ"
    },
    "active": {
      "one": "چلدی منتقلی: {count}",
      "other": "چلدیاں منتقلیاں: {count}"
    },
    "seconds": {
      "other": "{count} سیکنڈ"
    }
  },
  "pa-Guru": {
    "items": {
      "one": "{count} ਆਈਟਮ ਤਿਆਰ",
      "other": "{count} ਆਈਟਮਾਂ ਤਿਆਰ"
    },
    "found": {
      "other": "{count} ਮਿਲੇ"
    },
    "saved": {
      "other": "{count} ਸੰਭਾਲੇ"
    },
    "active": {
      "one": "ਸਰਗਰਮ ਟ੍ਰਾਂਸਫਰ: {count}",
      "other": "ਸਰਗਰਮ ਟ੍ਰਾਂਸਫਰ: {count}"
    },
    "seconds": {
      "other": "{count} ਸਕਿੰਟ"
    }
  },
  "ms": {
    "items": {
      "one": "{count} item sedia",
      "other": "{count} item sedia"
    },
    "found": {
      "other": "{count} ditemui"
    },
    "saved": {
      "other": "{count} disimpan"
    },
    "active": {
      "one": "{count} pemindahan aktif",
      "other": "{count} pemindahan aktif"
    },
    "seconds": {
      "other": "{count} saat"
    }
  },
  "my": {
    "items": {
      "one": "အဆင်သင့် {count} ခု",
      "other": "အဆင်သင့် {count} ခု"
    },
    "found": {
      "other": "တွေ့ရှိ {count} ခု"
    },
    "saved": {
      "other": "သိမ်းထား {count} ခု"
    },
    "active": {
      "one": "လွှဲပြောင်းနေသည် {count} ခု",
      "other": "လွှဲပြောင်းနေသည် {count} ခု"
    },
    "seconds": {
      "other": "{count} စက္ကန့်"
    }
  },
  "km": {
    "items": {
      "one": "ត្រៀមរួច {count}",
      "other": "ត្រៀមរួច {count}"
    },
    "found": {
      "other": "រកឃើញ {count}"
    },
    "saved": {
      "other": "បានរក្សាទុក {count}"
    },
    "active": {
      "one": "ការផ្ទេរកំពុងដំណើរការ៖ {count}",
      "other": "ការផ្ទេរកំពុងដំណើរការ៖ {count}"
    },
    "seconds": {
      "other": "{count} វិ"
    }
  },
  "lo": {
    "items": {
      "one": "ພ້ອມ {count} ລາຍການ",
      "other": "ພ້ອມ {count} ລາຍການ"
    },
    "found": {
      "other": "ພົບ {count}"
    },
    "saved": {
      "other": "ບັນທຶກແລ້ວ {count}"
    },
    "active": {
      "one": "ການໂອນທີ່ເຄື່ອນໄຫວ: {count}",
      "other": "ການໂອນທີ່ເຄື່ອນໄຫວ: {count}"
    },
    "seconds": {
      "other": "{count} ວິ"
    }
  },
  "pl": {
    "items": {
      "one": "Gotowy element: {count}",
      "other": "Gotowe elementy: {count}"
    },
    "found": {
      "other": "Znaleziono: {count}"
    },
    "saved": {
      "other": "Zapisano: {count}"
    },
    "active": {
      "one": "Aktywny transfer: {count}",
      "other": "Aktywne transfery: {count}"
    },
    "seconds": {
      "other": "{count} s"
    }
  },
  "ro": {
    "items": {
      "one": "Element pregătit: {count}",
      "other": "Elemente pregătite: {count}"
    },
    "found": {
      "other": "Găsite: {count}"
    },
    "saved": {
      "other": "Salvate: {count}"
    },
    "active": {
      "one": "Transfer activ: {count}",
      "other": "Transferuri active: {count}"
    },
    "seconds": {
      "other": "{count} s"
    }
  },
  "nl": {
    "items": {
      "one": "{count} item gereed",
      "other": "{count} items gereed"
    },
    "found": {
      "other": "{count} gevonden"
    },
    "saved": {
      "other": "{count} opgeslagen"
    },
    "active": {
      "one": "{count} actieve overdracht",
      "other": "{count} actieve overdrachten"
    },
    "seconds": {
      "other": "{count} sec"
    }
  },
  "pt-PT": {
    "items": {
      "one": "{count} item pronto",
      "other": "{count} itens prontos"
    },
    "found": {
      "other": "{count} encontrados"
    },
    "saved": {
      "other": "{count} guardados"
    },
    "active": {
      "one": "{count} transferência ativa",
      "other": "{count} transferências ativas"
    },
    "seconds": {
      "other": "{count} s"
    }
  },
  "cs": {
    "items": {
      "one": "Připravená položka: {count}",
      "other": "Připravené položky: {count}"
    },
    "found": {
      "other": "Nalezeno: {count}"
    },
    "saved": {
      "other": "Uloženo: {count}"
    },
    "active": {
      "one": "Aktivní přenos: {count}",
      "other": "Aktivní přenosy: {count}"
    },
    "seconds": {
      "other": "{count} s"
    }
  },
  "el": {
    "items": {
      "one": "{count} στοιχείο έτοιμο",
      "other": "{count} στοιχεία έτοιμα"
    },
    "found": {
      "other": "Βρέθηκαν {count}"
    },
    "saved": {
      "other": "Αποθηκεύτηκαν {count}"
    },
    "active": {
      "one": "{count} ενεργή μεταφορά",
      "other": "{count} ενεργές μεταφορές"
    },
    "seconds": {
      "other": "{count} δευτ."
    }
  },
  "sv": {
    "items": {
      "one": "{count} objekt redo",
      "other": "{count} objekt redo"
    },
    "found": {
      "other": "{count} hittade"
    },
    "saved": {
      "other": "{count} sparade"
    },
    "active": {
      "one": "{count} aktiv överföring",
      "other": "{count} aktiva överföringar"
    },
    "seconds": {
      "other": "{count} sek"
    }
  },
  "hu": {
    "items": {
      "one": "{count} elem kész",
      "other": "{count} elem kész"
    },
    "found": {
      "other": "{count} találat"
    },
    "saved": {
      "other": "{count} mentve"
    },
    "active": {
      "one": "{count} aktív átvitel",
      "other": "{count} aktív átvitel"
    },
    "seconds": {
      "other": "{count} mp"
    }
  },
  "ja": {
    "items": {
      "one": "{count} 件の項目が準備完了",
      "other": "{count} 件の項目が準備完了"
    },
    "found": {
      "other": "{count} 件見つかりました"
    },
    "saved": {
      "other": "{count} 件保存済み"
    },
    "active": {
      "one": "転送中：{count} 件",
      "other": "転送中：{count} 件"
    },
    "seconds": {
      "other": "{count} 秒"
    }
  },
  "ko": {
    "items": {
      "one": "{count}개 항목 준비됨",
      "other": "{count}개 항목 준비됨"
    },
    "found": {
      "other": "{count}개 찾음"
    },
    "saved": {
      "other": "{count}개 저장됨"
    },
    "active": {
      "one": "진행 중인 전송 {count}개",
      "other": "진행 중인 전송 {count}개"
    },
    "seconds": {
      "other": "{count}초"
    }
  },
  "tr": {
    "items": {
      "one": "{count} öğe hazır",
      "other": "{count} öğe hazır"
    },
    "found": {
      "other": "{count} bulundu"
    },
    "saved": {
      "other": "{count} kaydedildi"
    },
    "active": {
      "one": "{count} etkin aktarım",
      "other": "{count} etkin aktarım"
    },
    "seconds": {
      "other": "{count} sn"
    }
  },
  "ru": {
    "items": {
      "one": "Готово элементов: {count}",
      "other": "Готово элементов: {count}"
    },
    "found": {
      "other": "Найдено: {count}"
    },
    "saved": {
      "other": "Сохранено: {count}"
    },
    "active": {
      "one": "Активная передача: {count}",
      "other": "Активные передачи: {count}"
    },
    "seconds": {
      "other": "{count} с"
    }
  },
  "uk": {
    "items": {
      "one": "Готовий елемент: {count}",
      "other": "Готові елементи: {count}"
    },
    "found": {
      "other": "Знайдено: {count}"
    },
    "saved": {
      "other": "Збережено: {count}"
    },
    "active": {
      "one": "Активна передача: {count}",
      "other": "Активні передачі: {count}"
    },
    "seconds": {
      "other": "{count} с"
    }
  },
  "fa": {
    "items": {
      "one": "{count} مورد آماده",
      "other": "{count} مورد آماده"
    },
    "found": {
      "other": "{count} یافت شد"
    },
    "saved": {
      "other": "{count} ذخیره شد"
    },
    "active": {
      "one": "انتقال فعال: {count}",
      "other": "انتقال‌های فعال: {count}"
    },
    "seconds": {
      "other": "{count} ثانیه"
    }
  },
  "zh-Hant": {
    "items": {
      "one": "{count} 個項目已就緒",
      "other": "{count} 個項目已就緒"
    },
    "found": {
      "other": "找到 {count} 個"
    },
    "saved": {
      "other": "已儲存 {count} 個"
    },
    "active": {
      "one": "{count} 個進行中的傳輸",
      "other": "{count} 個進行中的傳輸"
    },
    "seconds": {
      "other": "{count} 秒"
    }
  },
  "es-ES": {
    "items": {
      "one": "{count} elemento listo",
      "other": "{count} elementos listos"
    },
    "found": {
      "other": "{count} encontrados"
    },
    "saved": {
      "other": "{count} guardados"
    },
    "active": {
      "one": "{count} transferencia activa",
      "other": "{count} transferencias activas"
    },
    "seconds": {
      "other": "{count} s"
    }
  },
  "es-419": {
    "items": {
      "one": "{count} elemento listo",
      "other": "{count} elementos listos"
    },
    "found": {
      "other": "{count} encontrados"
    },
    "saved": {
      "other": "{count} guardados"
    },
    "active": {
      "one": "{count} transferencia activa",
      "other": "{count} transferencias activas"
    },
    "seconds": {
      "other": "{count} s"
    }
  }
};
