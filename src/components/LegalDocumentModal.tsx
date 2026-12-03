import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { FileText, Info, ShieldCheck } from "lucide-react-native";
import { LegalSection, LEGAL_LAST_UPDATED, PRIVACY_SECTIONS, TERMS_SECTIONS } from "@/constants/legal";
import { useTheme } from "@/hooks/useTheme";
import { AppModal } from "@/components/AppModal";

const DOCUMENT_HEADERS = {
  about: { title: "About CrossBeam", Icon: Info },
  privacy: { title: "Privacy Policy", Icon: ShieldCheck },
  terms: { title: "Terms of Service", Icon: FileText },
};

export type DocumentKind = keyof typeof DOCUMENT_HEADERS;

type Props = {
  kind: DocumentKind;
  visible: boolean;
  sections: LegalSection[];
  version: string;
  onClose: () => void;
  inline?: boolean;
};

export const LegalDocumentModal = ({
  kind,
  visible,
  sections,
  version,
  onClose,
  inline = false,
}: Props) => {
  const { colors } = useTheme();
  const { t, language } = useLanguage();
  const { title, Icon } = DOCUMENT_HEADERS[kind];

  return (
    <AppModal
      visible={visible}
      inline={inline}
      onClose={onClose}
      title={t(title)}
      icon={Icon}
      subtitle={
        kind === "about"
          ? t("Version {version}", { version })
          : t("Last updated {date}", { date: LEGAL_LAST_UPDATED })
      }
      contentKey={kind}
    >
      {language !== "en" && kind !== "about" && <Message message="The official legal document is provided in English." style={[S.body, { color: colors.textMuted }]} />}
      {sections.map((section) => (
        <View key={section.title} style={[S.section, kind !== "about" && S.englishSection]}>
          <Text style={[S.sectionTitle, kind !== "about" && S.englishText, { color: colors.textPrimary }]}>
            {kind === "about" ? t(section.title) : section.title}
          </Text>
          <Text style={[S.body, kind !== "about" && S.englishText, { color: colors.textSecondary }]}>
            {kind === "about" ? t(section.body) : section.body}
          </Text>
        </View>
      ))}
      {kind === "about" && [
        { title: "Privacy Policy", sections: PRIVACY_SECTIONS },
        { title: "Terms of Service", sections: TERMS_SECTIONS },
      ].map((document) => (
        <View key={document.title} style={[S.document, { borderTopColor: colors.borderStrong }]}>
          <Message accessibilityRole="header" style={[S.documentTitle, { color: colors.textPrimary }]} message={document.title} />
          <Text style={[S.body, { color: colors.textMuted }]}>{t("Last updated {date}", { date: LEGAL_LAST_UPDATED })}</Text>
          {language !== "en" && <Message message="The official legal document is provided in English." style={[S.body, { color: colors.textMuted }]} />}
          {document.sections.map((section) => (
            <View key={section.title} style={S.section}>
              <Text style={[S.sectionTitle, { color: colors.textPrimary }]}>{section.title}</Text>
              <Text style={[S.body, { color: colors.textSecondary }]}>{section.body}</Text>
            </View>
          ))}
        </View>
      ))}
    </AppModal>
  );
};

const S = StyleSheet.create({
  document: { borderTopWidth: 1, paddingTop: 20, gap: 18 },
  documentTitle: { fontSize: Platform.isTV ? 28 : 21, fontWeight: "900" },
  section: { gap: 7 },
  englishSection: { direction: "ltr" },
  englishText: { textAlign: "left", writingDirection: "ltr" },
  sectionTitle: { fontSize: Platform.isTV ? 23 : 15, fontWeight: "900", letterSpacing: 0.4 },
  body: { fontSize: Platform.isTV ? 20 : 14, lineHeight: Platform.isTV ? 29 : 22, fontWeight: "500" },
});
