import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React, { useState } from "react";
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
  STUDIO_DESCRIPTION,
  STUDIO_NAME,
  STUDIO_TAGLINE,
  STUDIO_WEBSITE_URL,
} from "@/constants/studio";
import { useTheme } from "@/hooks/useTheme";
import { AppModal } from "@/components/AppModal";
import { FocusablePressable } from "@/components/FocusablePressable";
import { YAPStudioMark } from "@/components/YAPStudioMark";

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
  onOpenDocument?: (kind: Exclude<DocumentKind, "about">) => void;
  inline?: boolean;
};

export const LegalDocumentModal = ({
  kind,
  visible,
  sections,
  version,
  onClose,
  onOpenDocument,
  inline = false,
}: Props) => {
  const { colors } = useTheme();
  const { t, language } = useLanguage();
  const [showStudioDetails, setShowStudioDetails] = useState(false);
  const { title, Icon } = DOCUMENT_HEADERS[kind];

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
            <View style={S.studioHero}>
              <View style={S.studioLogoTile}>
                <YAPStudioMark size={Platform.isTV ? 82 : 68} />
              </View>
              <Text style={[S.studioName, { color: colors.textPrimary }]}>{STUDIO_NAME}</Text>
              <Text style={[S.studioTagline, { color: colors.textPrimary }, S.englishText, { textAlign: "center", alignSelf: "center" }]}>{STUDIO_TAGLINE}</Text>
              <View style={S.studioAccentRule}><View style={S.studioAccentLime} /><View style={S.studioAccentOrange} /></View>
            </View>
            <Text style={[S.studioDescription, { color: colors.textSecondary }, S.englishText]}>
              {STUDIO_DESCRIPTION}
            </Text>
            <View style={[S.productBadge, { backgroundColor: colors.accentHighlight }]}>
              <Text style={[S.productBadgeEyebrow, { color: colors.textSecondary }]}>A PRODUCT BY</Text>
              <Text style={[S.productName, { color: colors.textPrimary }]}>CrossBeam</Text>
              <Text style={[S.productDescription, { color: colors.textSecondary }]}>
                Simple, direct file sharing between Android devices and Android TVs.
              </Text>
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
          {kind === "about" && (
            <View style={[S.aboutHero, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
              <View style={S.studioLogoTile}>
                <YAPStudioMark size={Platform.isTV ? 94 : 78} />
              </View>
              <Text style={[S.aboutStudioName, { color: colors.textPrimary }]}>YAP STUDIO</Text>
              <Text style={[S.aboutTagline, { color: colors.textPrimary }, S.englishText, { textAlign: "center", alignSelf: "center" }]}>
                INDEPENDENT BY NATURE.
              </Text>
              <View style={S.studioAccentRule}><View style={S.studioAccentLime} /><View style={S.studioAccentOrange} /></View>
              <Text style={[S.aboutStudioCaption, { color: colors.textSecondary }, S.englishText]}>
                Independent creative technology studio
              </Text>
            </View>
          )}

          {kind === "about" && (
            <Message
              accessibilityRole="header"
              style={[S.aboutSectionHeading, { color: colors.textPrimary }]}
              message="About CrossBeam"
            />
          )}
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
              <View style={S.studioCardTop}>
                <View style={S.studioMiniMark}>
                  <YAPStudioMark size={32} />
                </View>
                <View style={S.studioBrandCopy}>
                  <Text style={[S.studioCardEyebrow, { color: colors.textMuted }]}>THE STUDIO</Text>
                  <Text style={[S.studioName, { color: colors.textPrimary }]}>{STUDIO_NAME}</Text>
                  <Text style={[S.studioTagline, { color: colors.textSecondary }]}>{STUDIO_TAGLINE}</Text>
                </View>
                <ChevronRight size={20} color={colors.textMuted} />
              </View>
              <Text style={[S.studioDescription, { color: colors.textSecondary }, S.englishText]}>
                {STUDIO_DESCRIPTION}
              </Text>
              <Text style={[S.studioRelationship, { color: colors.textMuted }, S.englishText]}>
                Discover more about the studio
              </Text>
            </FocusablePressable>
          )}
          {kind === "about" && Platform.isTV && [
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
          {kind === "about" && !Platform.isTV && (
            <View style={S.mobileLegalLinks}>
              <FocusablePressable onPress={() => onOpenDocument?.("privacy")} style={[S.mobileLegalLink, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}
              >
                <ShieldCheck size={20} color={colors.accent} />
                <View style={S.contactCopy}>
                  <Message style={[S.contactLabel, { color: colors.textPrimary }]} message="Privacy Policy" />
                  <Text style={[S.mobileLegalCaption, { color: colors.textMuted }]}>How CrossBeam handles your information</Text>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </FocusablePressable>
              <FocusablePressable onPress={() => onOpenDocument?.("terms")} style={[S.mobileLegalLink, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}
              >
                <FileText size={20} color={colors.accent} />
                <View style={S.contactCopy}>
                  <Message style={[S.contactLabel, { color: colors.textPrimary }]} message="Terms of Service" />
                  <Text style={[S.mobileLegalCaption, { color: colors.textMuted }]}>Rules for using CrossBeam</Text>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </FocusablePressable>
            </View>
          )}
        </>
      )}
    </AppModal>
  );
};

const S = StyleSheet.create({
  document: { borderTopWidth: 1, paddingTop: 20, gap: 18 },
  mobileLegalLinks: { gap: 10, marginTop: 4 },
  mobileLegalLink: { minHeight: 68, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12 },
  mobileLegalCaption: { fontSize: 12, lineHeight: 18 },
  documentTitle: { fontSize: Platform.isTV ? 28 : 21, fontWeight: "900" },
  section: { gap: 7 },
  englishSection: { direction: "ltr" },
  englishText: { direction: "ltr", textAlign: "left", writingDirection: "ltr", letterSpacing: 0, alignSelf: "stretch" },
  sectionTitle: { fontSize: Platform.isTV ? 23 : 16, lineHeight: Platform.isTV ? 34 : 25, fontWeight: "700" },
  body: { fontSize: Platform.isTV ? 20 : 14, lineHeight: Platform.isTV ? 32 : 24, fontWeight: "500" },
  aboutHero: {
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: Platform.isTV ? 28 : 22,
    gap: 9,
  },
  studioLogoTile: {
    width: Platform.isTV ? 112 : 96,
    height: Platform.isTV ? 112 : 96,
    borderRadius: Platform.isTV ? 27 : 23,
    backgroundColor: "#181C1D",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 3,
  },
  aboutStudioName: {
    fontSize: Platform.isTV ? 25 : 20,
    fontWeight: "900",
    letterSpacing: 3.2,
    textAlign: "center",
  },
  aboutTagline: {
    fontSize: Platform.isTV ? 15 : 12,
    fontWeight: "900",
    letterSpacing: 1.15,
    textAlign: "center",
    includeFontPadding: false,
  },
  studioAccentRule: {
    width: 54,
    height: 3,
    flexDirection: "row",
    overflow: "hidden",
    borderRadius: 2,
    marginVertical: 3,
  },
  studioAccentLime: {
    flex: 1,
    backgroundColor: "#B6FF38",
  },
  studioAccentOrange: {
    flex: 1,
    backgroundColor: "#FF8A3D",
  },
  aboutStudioCaption: {
    fontSize: Platform.isTV ? 16 : 12,
    fontWeight: "600",
    textAlign: "center",
  },
  aboutSectionHeading: {
    fontSize: Platform.isTV ? 25 : 19,
    fontWeight: "900",
    marginTop: 4,
  },
  studioSection: {
    borderWidth: 1,
    borderRadius: 18,
    padding: Platform.isTV ? 22 : 16,
    gap: Platform.isTV ? 16 : 12,
  },
  studioCardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  studioMiniMark: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#181C1D",
    alignItems: "center",
    justifyContent: "center",
  },
  studioBrandCopy: { flex: 1, gap: 2 },
  studioCardEyebrow: { fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  studioName: {
    fontSize: Platform.isTV ? 25 : 18,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
  studioTagline: {
    fontSize: Platform.isTV ? 16 : 12,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  studioDescription: {
    fontSize: Platform.isTV ? 19 : 14,
    lineHeight: Platform.isTV ? 29 : 22,
    fontWeight: "500",
    textAlign: "left",
  },
  studioRelationship: {
    fontSize: Platform.isTV ? 16 : 12,
    lineHeight: Platform.isTV ? 24 : 19,
    fontWeight: "700",
  },
  studioDetails: { gap: 18 },
  studioDetailsCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: Platform.isTV ? 24 : 18,
    gap: 18,
  },
  studioHero: { alignItems: "center", gap: 9 },
  productBadge: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 5,
    alignSelf: "stretch",
  },
  productBadgeEyebrow: { fontSize: 10, fontWeight: "900", letterSpacing: 1.4 },
  productName: { fontSize: Platform.isTV ? 22 : 18, fontWeight: "900" },
  productDescription: { fontSize: Platform.isTV ? 16 : 13, lineHeight: Platform.isTV ? 24 : 20 },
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
