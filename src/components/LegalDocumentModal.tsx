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
      title={title}
      icon={Icon}
      subtitle={
        kind === "about"
          ? t("Version {version}", { version })
          : t("Last updated {date}", { date: "\u2066" + LEGAL_LAST_UPDATED + "\u2069" })
      }
      contentKey={kind}
    >
      {language !== "en" && kind !== "about" && <Message message="The official legal document is provided in English." style={[S.body, { color: colors.textMuted }]} />}
      {sections.map((section) => (
        <View key={section.title} style={[S.section, kind !== "about" && S.englishSection]}>
          {kind === "about" ? (
            <>
              <Message style={[S.sectionTitle, { color: colors.textPrimary }]} message={section.title} />
              <Message style={[S.body, { color: colors.textSecondary }]} message={section.body} />
            </>
          ) : (
            <>
              <Text style={[S.sectionTitle, { color: colors.textPrimary }, S.englishText]}>{section.title}</Text>
              <Text style={[S.body, { color: colors.textSecondary }, S.englishText]}>{section.body}</Text>
            </>
          )}
        </View>
      ))}
      {kind === "about" && [
        { title: "Privacy Policy", sections: PRIVACY_SECTIONS },
        { title: "Terms of Service", sections: TERMS_SECTIONS },
      ].map((document) => (
        <View key={document.title} style={[S.document, { borderTopColor: colors.borderStrong }]}>
          <Message accessibilityRole="header" style={[S.documentTitle, { color: colors.textPrimary }]} message={document.title} />
          <Text style={[S.body, { color: colors.textMuted }]}>{t("Last updated {date}", { date: "\u2066" + LEGAL_LAST_UPDATED + "\u2069" })}</Text>
          {language !== "en" && <Message message="The official legal document is provided in English." style={[S.body, { color: colors.textMuted }]} />}
          {document.sections.map((section) => (
            <View key={section.title} style={[S.section, S.englishSection]}>
              <Text style={[S.sectionTitle, { color: colors.textPrimary }, S.englishText]}>{section.title}</Text>
              <Text style={[S.body, { color: colors.textSecondary }, S.englishText]}>{section.body}</Text>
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
  englishText: { direction: "ltr", textAlign: "left", writingDirection: "ltr", letterSpacing: 0, alignSelf: "stretch" },
  sectionTitle: { fontSize: Platform.isTV ? 23 : 16, lineHeight: Platform.isTV ? 34 : 25, fontWeight: "700" },
  body: { fontSize: Platform.isTV ? 20 : 14, lineHeight: Platform.isTV ? 32 : 24, fontWeight: "500" },
});
