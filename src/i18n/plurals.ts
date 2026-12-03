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
