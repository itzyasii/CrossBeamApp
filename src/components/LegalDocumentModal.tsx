import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React, { useEffect, useState } from "react";
import { Alert, Linking, Platform, StyleSheet, Text, View } from "react-native";
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  FileText,
  Info,
  Mail,
  ShieldCheck,
} from "lucide-react-native";
import { LegalSection, LEGAL_LAST_UPDATED, PRIVACY_SECTIONS, TERMS_SECTIONS } from "@/constants/legal";
import {
  STUDIO_CONTACT_EMAIL,
  STUDIO_NAME,
  STUDIO_TAGLINE,
  STUDIO_WEBSITE_URL,
} from "@/constants/studio";
import { useTheme } from "@/hooks/useTheme";
import { AppModal } from "@/components/AppModal";
import { FocusablePressable } from "@/components/FocusablePressable";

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
  const [showStudioDetails, setShowStudioDetails] = useState(false);
  const { title, Icon } = DOCUMENT_HEADERS[kind];

  useEffect(() => {
    if (!visible) setShowStudioDetails(false);
  }, [visible, kind]);

  const handleClose = () => {
    if (showStudioDetails) {
      setShowStudioDetails(false);
      return;
    }
    onClose();
  };

  const openStudioContact = async () => {
    try {
      await Linking.openURL(`mailto:${STUDIO_CONTACT_EMAIL}`);
    } catch {
      Alert.alert(t("Unable to open email"), STUDIO_CONTACT_EMAIL);
    }
  };

  const openStudioWebsite = async () => {
    if (!STUDIO_WEBSITE_URL) return;
    try {
      await Linking.openURL(STUDIO_WEBSITE_URL);
    } catch {
      Alert.alert(t("Unable to open link"), STUDIO_WEBSITE_URL);
    }
  };

  return (
    <AppModal
      visible={visible}
      inline={inline}
      onClose={handleClose}
      title={showStudioDetails ? STUDIO_NAME : title}
      icon={showStudioDetails ? Building2 : Icon}
      subtitle={
        showStudioDetails
          ? STUDIO_TAGLINE
          : kind === "about"
            ? t("Version {version}", { version })
            : t("Last updated {date}", { date: "\u2066" + LEGAL_LAST_UPDATED + "\u2069" })
      }
      contentKey={showStudioDetails ? "studio-details" : kind}
    >
      {showStudioDetails ? (
        <View style={S.studioDetails}>
          <FocusablePressable
            onPress={() => setShowStudioDetails(false)}
            style={[S.backButton, { borderColor: colors.borderStrong }]}
          >
            <ArrowLeft size={18} color={colors.textSecondary} />
            <Message style={{ color: colors.textSecondary, fontWeight: "700" }} message="Back to About CrossBeam" />
          </FocusablePressable>

          <View style={[S.studioDetailsCard, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
            <View style={S.studioBrandRow}>
              <View style={S.studioMark}>
                <Text style={S.studioMarkText}>YAP</Text>
              </View>
              <View style={S.studioBrandCopy}>
                <Text style={[S.studioName, { color: colors.textPrimary }]}>{STUDIO_NAME}</Text>
                <Text style={[S.studioTagline, { color: colors.textSecondary }]}>{STUDIO_TAGLINE}</Text>
              </View>
            </View>
            <Text style={[S.studioDescription, { color: colors.textSecondary }, S.englishText]}>
              YAP Studio is an independent software development studio focused on creating useful, intuitive, and thoughtfully designed digital products.
            </Text>
            <View style={[S.productBadge, { backgroundColor: colors.accentHighlight }]}>
              <Text style={[S.productBadgeText, { color: colors.textPrimary }]}>A product by {STUDIO_NAME}</Text>
              <Text style={[S.productName, { color: colors.textPrimary }]}>CrossBeam</Text>
            </View>
          </View>

          <View style={S.contactSection}>
            <Message accessibilityRole="header" style={[S.contactHeading, { color: colors.textPrimary }]} message="Contact the studio" />
            <FocusablePressable
              onPress={openStudioContact}
              style={[S.contactRow, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}
            >
              <Mail size={20} color={colors.accent} />
              <View style={S.contactCopy}>
                <Message style={[S.contactLabel, { color: colors.textPrimary }]} message="Email" />
                <Text selectable style={[S.contactValue, { color: colors.textSecondary }]}>{STUDIO_CONTACT_EMAIL}</Text>
              </View>
              <ChevronRight size={18} color={colors.textMuted} />
            </FocusablePressable>
            {STUDIO_WEBSITE_URL && (
              <FocusablePressable
                onPress={openStudioWebsite}
                style={[S.contactRow, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}
              >
                <Building2 size={20} color={colors.accent} />
                <View style={S.contactCopy}>
                  <Message style={[S.contactLabel, { color: colors.textPrimary }]} message="Website" />
                  <Text style={[S.contactValue, { color: colors.textSecondary }]}>{STUDIO_WEBSITE_URL}</Text>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </FocusablePressable>
            )}
          </View>
        </View>
      ) : (
        <>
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
            <FocusablePressable
              accessibilityLabel={`Learn more about ${STUDIO_NAME}`}
              accessibilityHint="Opens studio information and contact details"
              onPress={() => setShowStudioDetails(true)}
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
                  <Text style={[S.studioName, { color: colors.textPrimary }]}>{STUDIO_NAME}</Text>
                  <Text style={[S.studioTagline, { color: colors.textSecondary }]}>{STUDIO_TAGLINE}</Text>
                </View>
                <ChevronRight size={20} color={colors.textMuted} />
              </View>
              <Text style={[S.studioDescription, { color: colors.textSecondary }, S.englishText]}>
                An independent software development studio creating useful, intuitive, and thoughtfully designed digital products.
              </Text>
              <Text style={[S.studioRelationship, { color: colors.textMuted }, S.englishText]}>
                CrossBeam is a {STUDIO_NAME} product.
              </Text>
            </FocusablePressable>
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
        </>
      )}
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
  studioDetails: { gap: 18 },
  backButton: {
    minHeight: 44,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 12,
  },
  studioDetailsCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: Platform.isTV ? 24 : 18,
    gap: 18,
  },
  productBadge: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 3,
    alignSelf: "stretch",
  },
  productBadgeText: { fontSize: 12, fontWeight: "700" },
  productName: { fontSize: Platform.isTV ? 22 : 18, fontWeight: "900" },
  contactSection: { gap: 10 },
  contactHeading: { fontSize: Platform.isTV ? 21 : 16, fontWeight: "800" },
  contactRow: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  contactCopy: { flex: 1, minWidth: 0, gap: 3 },
  contactLabel: { fontSize: 14, fontWeight: "800" },
  contactValue: { fontSize: Platform.isTV ? 16 : 12, flexShrink: 1 },
});
