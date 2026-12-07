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
      {kind === "about" && (
        <View
          accessibilityLabel="YAP Studio, Software with purpose. The independent software studio behind CrossBeam."
          style={[
            S.studioSection,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          <View style={S.studioBrandRow}>
            <View style={S.studioMark}>
              <Text style={S.studioMarkText}>YAP</Text>
            </View>
            <View style={S.studioBrandCopy}>
              <Text style={[S.studioName, { color: colors.textPrimary }]}>YAP Studio</Text>
              <Text style={[S.studioTagline, { color: colors.textSecondary }]}>Software with purpose.</Text>
            </View>
          </View>
          <Text style={[S.studioDescription, { color: colors.textSecondary }, S.englishText]}>
            YAP Studio is an independent software development studio focused on creating useful, intuitive, and thoughtfully designed digital products.
          </Text>
          <Text style={[S.studioRelationship, { color: colors.textMuted }, S.englishText]}>
            CrossBeam is a YAP Studio product, built to make sharing across Android devices and TV simple.
          </Text>
        </View>
      )}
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
  studioSection: {
    borderWidth: 1,
    borderRadius: 18,
    padding: Platform.isTV ? 22 : 16,
    gap: Platform.isTV ? 16 : 12,
  },
  studioBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  studioMark: {
    width: Platform.isTV ? 58 : 48,
    height: Platform.isTV ? 58 : 48,
    borderRadius: Platform.isTV ? 15 : 13,
    backgroundColor: "#181C1D",
    alignItems: "center",
    justifyContent: "center",
  },
  studioMarkText: {
    color: "#FDFDFE",
    fontSize: Platform.isTV ? 17 : 14,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  studioBrandCopy: { flex: 1, gap: 2 },
  studioName: {
    fontSize: Platform.isTV ? 25 : 18,
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  studioTagline: {
    fontSize: Platform.isTV ? 17 : 13,
    fontWeight: "600",
  },
  studioDescription: {
    fontSize: Platform.isTV ? 19 : 14,
    lineHeight: Platform.isTV ? 29 : 22,
    fontWeight: "500",
  },
  studioRelationship: {
    fontSize: Platform.isTV ? 16 : 12,
    lineHeight: Platform.isTV ? 24 : 19,
    fontWeight: "600",
  },
});
