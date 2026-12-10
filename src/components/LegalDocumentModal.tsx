import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React from "react";
import { Alert, Linking, Platform, StyleSheet, Text, View } from "react-native";
import {
  ChevronRight,
  ExternalLink,
  FileText,
  Info,
  ShieldCheck,
} from "lucide-react-native";
import {
  LegalSection,
  LEGAL_LAST_UPDATED,
  PRIVACY_SECTIONS,
  TERMS_SECTIONS,
} from "@/constants/legal";
import { STUDIO_NAME, STUDIO_WEBSITE_URL } from "@/constants/studio";
import { useTheme } from "@/hooks/useTheme";
import { AppModal } from "@/components/AppModal";
import { FocusablePressable } from "@/components/FocusablePressable";
import { YAPStudioMark } from "@/components/YAPStudioMark";
import { CrossBeamLogo } from "@/components/CrossBeamLogo";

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
  const { title, Icon } = DOCUMENT_HEADERS[kind];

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
      onClose={onClose}
      title={title}
      icon={Icon}
      subtitle={
        kind === "about"
          ? t("Version {version}", { version })
          : t("Last updated {date}", {
              date: "\u2066" + LEGAL_LAST_UPDATED + "\u2069",
            })
      }
      contentKey={kind}
    >
      {kind === "about" && (
        <View style={S.productIntro}>
          <View style={S.productBrand}>
            <CrossBeamLogo size={Platform.isTV ? 104 : 76} animate={false} />
            <View style={S.productTitleCopy}>
              <Text style={[S.productTitle, { color: colors.textPrimary }]}>
                CrossBeam
              </Text>
              <Text style={[S.productEyebrow, { color: colors.textSecondary }]}>
                LOCAL FILE SHARING
              </Text>
            </View>
          </View>
          <View
            style={[S.accentRule, { backgroundColor: colors.borderStrong }]}
          >
            <View style={S.accentLime} />
            <View style={S.accentOrange} />
          </View>
          <Text style={[S.productPromise, { color: colors.textPrimary }]}>
            From your phone to the big screen. From one device to another.
          </Text>
        </View>
      )}

      {language !== "en" && kind !== "about" && (
        <Message
          message="The official legal document is provided in English."
          style={[S.body, { color: colors.textMuted }]}
        />
      )}

      {sections.map((section) => (
        <View
          key={section.title}
          style={[S.section, kind !== "about" && S.englishSection]}
        >
          {kind === "about" ? (
            <>
              <Message
                style={[S.sectionTitle, { color: colors.textPrimary }]}
                message={section.title}
              />
              <Message
                style={[S.body, { color: colors.textSecondary }]}
                message={section.body}
              />
            </>
          ) : (
            <>
              <Text
                style={[
                  S.sectionTitle,
                  { color: colors.textPrimary },
                  S.englishText,
                ]}
              >
                {section.title}
              </Text>
              <Text
                style={[S.body, { color: colors.textSecondary }, S.englishText]}
              >
                {section.body}
              </Text>
            </>
          )}
        </View>
      ))}

      {kind === "about" && (
        <View
          style={[S.studioAttribution, { borderTopColor: colors.borderStrong }]}
        >
          <View style={S.studioIdentity}>
            <View style={S.studioMark}>
              <YAPStudioMark size={Platform.isTV ? 42 : 28} />
            </View>
            <View style={S.studioCopy}>
              <Text style={[S.studioEyebrow, { color: colors.textMuted }]}>
                DESIGNED & DEVELOPED BY
              </Text>
              <Text style={[S.studioName, { color: colors.textPrimary }]}>
                {STUDIO_NAME}
              </Text>
              {Platform.isTV && (
                <Text
                  style={[S.studioDescriptor, { color: colors.textSecondary }]}
                >
                  Independent product studio
                </Text>
              )}
            </View>
          </View>
          {STUDIO_WEBSITE_URL && (
            <FocusablePressable
              accessibilityRole="link"
              accessibilityLabel="Visit YAP Studios website"
              onPress={openStudioWebsite}
              style={[S.websiteLink, { borderColor: colors.borderStrong }]}
              focusedStyle={{
                borderColor: colors.accentLight,
                backgroundColor: colors.accentHighlight,
              }}
            >
              <Text
                style={[S.websiteText, { color: colors.accent }]}
                numberOfLines={1}
              >
                Visit studio
              </Text>
              <ExternalLink size={16} color={colors.accent} />
            </FocusablePressable>
          )}
        </View>
      )}

      {kind === "about" &&
        Platform.isTV &&
        [
          { title: "Privacy Policy", sections: PRIVACY_SECTIONS },
          { title: "Terms of Service", sections: TERMS_SECTIONS },
        ].map((document) => (
          <View
            key={document.title}
            style={[S.document, { borderTopColor: colors.borderStrong }]}
          >
            <Message
              accessibilityRole="header"
              style={[S.documentTitle, { color: colors.textPrimary }]}
              message={document.title}
            />
            <Text style={[S.body, { color: colors.textMuted }]}>
              {t("Last updated {date}", {
                date: "\u2066" + LEGAL_LAST_UPDATED + "\u2069",
              })}
            </Text>
            {language !== "en" && (
              <Message
                message="The official legal document is provided in English."
                style={[S.body, { color: colors.textMuted }]}
              />
            )}
            {document.sections.map((section) => (
              <View key={section.title} style={[S.section, S.englishSection]}>
                <Text
                  style={[
                    S.sectionTitle,
                    { color: colors.textPrimary },
                    S.englishText,
                  ]}
                >
                  {section.title}
                </Text>
                <Text
                  style={[
                    S.body,
                    { color: colors.textSecondary },
                    S.englishText,
                  ]}
                >
                  {section.body}
                </Text>
              </View>
            ))}
          </View>
        ))}

      {kind === "about" && !Platform.isTV && (
        <View style={S.legalLinks}>
          <FocusablePressable
            onPress={() => onOpenDocument?.("privacy")}
            style={[S.legalLink, { borderColor: colors.borderStrong }]}
            focusedStyle={{
              borderColor: colors.accentLight,
              backgroundColor: colors.accentHighlight,
            }}
          >
            <ShieldCheck size={19} color={colors.accent} />
            <View style={S.legalCopy}>
              <Message
                style={[S.legalTitle, { color: colors.textPrimary }]}
                message="Privacy Policy"
              />
              <Text style={[S.legalCaption, { color: colors.textMuted }]}>
                How CrossBeam handles your information
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </FocusablePressable>
          <FocusablePressable
            onPress={() => onOpenDocument?.("terms")}
            style={[S.legalLink, { borderColor: colors.borderStrong }]}
            focusedStyle={{
              borderColor: colors.accentLight,
              backgroundColor: colors.accentHighlight,
            }}
          >
            <FileText size={19} color={colors.accent} />
            <View style={S.legalCopy}>
              <Message
                style={[S.legalTitle, { color: colors.textPrimary }]}
                message="Terms of Service"
              />
              <Text style={[S.legalCaption, { color: colors.textMuted }]}>
                Rules for using CrossBeam
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </FocusablePressable>
        </View>
      )}
    </AppModal>
  );
};

const S = StyleSheet.create({
  productIntro: {
    gap: Platform.isTV ? 18 : 13,
    paddingBottom: Platform.isTV ? 8 : 4,
  },
  productBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: Platform.isTV ? 20 : 14,
  },
  productTitleCopy: { flex: 1, gap: 4 },
  productTitle: {
    fontSize: Platform.isTV ? 38 : 29,
    lineHeight: Platform.isTV ? 46 : 36,
    fontWeight: "900",
    letterSpacing: -0.8,
  },
  productEyebrow: {
    fontSize: Platform.isTV ? 14 : 11,
    fontWeight: "900",
    letterSpacing: 1.8,
  },
  accentRule: {
    height: 3,
    borderRadius: 2,
    overflow: "hidden",
    flexDirection: "row",
    opacity: 0.8,
  },
  accentLime: { width: "58%", backgroundColor: "#B6FF38" },
  accentOrange: { flex: 1, backgroundColor: "#FF572E" },
  productPromise: {
    fontSize: Platform.isTV ? 22 : 16,
    lineHeight: Platform.isTV ? 32 : 24,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  section: { gap: 7 },
  englishSection: { direction: "ltr" },
  englishText: {
    direction: "ltr",
    textAlign: "left",
    writingDirection: "ltr",
    letterSpacing: 0,
    alignSelf: "stretch",
  },
  sectionTitle: {
    fontSize: Platform.isTV ? 23 : 16,
    lineHeight: Platform.isTV ? 34 : 25,
    fontWeight: "700",
  },
  body: {
    fontSize: Platform.isTV ? 20 : 14,
    lineHeight: Platform.isTV ? 32 : 24,
    fontWeight: "500",
  },
  studioAttribution: {
    borderTopWidth: 1,
    paddingTop: Platform.isTV ? 20 : 15,
    marginTop: 2,
    gap: Platform.isTV ? 16 : 12,
    flexDirection: Platform.isTV ? "column" : "row",
    alignItems: Platform.isTV ? "flex-start" : "center",
    justifyContent: "space-between",
  },
  studioIdentity: {
    flex: 1,
    width: Platform.isTV ? "100%" : undefined,
    flexDirection: "row",
    alignItems: "center",
    gap: Platform.isTV ? 14 : 10,
    minWidth: 0,
  },
  studioMark: {
    width: Platform.isTV ? 48 : 40,
    height: Platform.isTV ? 48 : 40,
    borderRadius: 12,
    backgroundColor: "#181C1D",
    alignItems: "center",
    justifyContent: "center",
  },
  studioCopy: { flex: 1, minWidth: 0, gap: 3 },
  studioEyebrow: {
    fontSize: Platform.isTV ? 11 : 9,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  studioName: { fontSize: Platform.isTV ? 22 : 14, fontWeight: "900" },
  studioDescriptor: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "500",
    marginTop: 2,
  },
  websiteLink: {
    alignSelf: Platform.isTV ? "flex-start" : undefined,
    minHeight: Platform.isTV ? 50 : 40,
    paddingHorizontal: Platform.isTV ? 15 : 11,
    borderWidth: 1,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  websiteText: { fontSize: Platform.isTV ? 15 : 12, fontWeight: "800" },
  legalLinks: { gap: 9, marginTop: 2 },
  legalLink: {
    minHeight: 62,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  legalCopy: { flex: 1, minWidth: 0, gap: 3 },
  legalTitle: { fontSize: 14, fontWeight: "800" },
  legalCaption: { fontSize: 11, lineHeight: 16 },
  document: { borderTopWidth: 1, paddingTop: 20, gap: 18 },
  documentTitle: { fontSize: Platform.isTV ? 28 : 21, fontWeight: "900" },
});
