import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import { layoutDirection, LTR_LAYOUT } from "@/i18n/rtl";
import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  AppState,
  Linking,
  FlatList,
  I18nManager,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  FileText,
  Folder,
  Search,
  Send,
  Trash2,
  X,
  RefreshCcw,
} from "lucide-react-native";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";

import { GlassCard } from "@/components/GlassCard";
import { useBrandedRefresh } from "@/components/BrandedRefresh";
import { useTheme } from "@/hooks/useTheme";
import { FocusablePressable } from "@/components/FocusablePressable";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { SelectedFile, TransferFileResult, TransferJob } from "@/types/domain";
import { formatBytes, formatDate } from "@/utils/helpers";
import { FONT_SIZE, RADIUS, SPACING } from "@/theme/colors";
import { transferPhaseLabel, transferRouteLabel } from "@/utils/transferCopy";
import { isActiveTransfer } from "@/utils/transferProgress";
import {
  CrossBeamActivity,
  TransferActivity,
} from "@/components/CrossBeamActivity";
import { TransferSuccessMark } from "@/components/TransferSuccessMark";
import { transferErrorSummary } from "@/utils/userMessage";
import {
  IntegrityReport,
  platformFeatureService,
  TransferCollection,
} from "@/services/platformFeatureService";

type HistoryScreenProps = {
  transfers: TransferJob[];
  hasMoreHistory?: boolean;
  loadingHistoryPage?: boolean;
  onLoadMoreHistory?: () => Promise<void>;
  active?: boolean;
  onRetry?: (id: string) => void;
  onCancel?: (id: string) => void;
  viewRequest?: { filter: "all" | "active" } | null;
  onClearHistory: () => Promise<void>;
  onSendReceivedFiles: (files: SelectedFile[]) => void;
};

const statusColor = (
  status: TransferJob["status"],
  colors: ReturnType<typeof useTheme>["colors"],
) => {
  if (status === "completed") return colors.success;
  if (status === "failed" || status === "cancelled" || status === "rejected")
    return colors.error;
  if (status === "blocked" || status === "paused") return colors.warning;
  return colors.accentLight;
};

const HISTORY_FILTERS = ["all", "sent", "received", "active"] as const;
type HistoryFilter = (typeof HISTORY_FILTERS)[number];

function HistoryAction({
  label,
  icon: Icon,
  onPress,
  tone = "secondary",
  expanded,
  preferredFocus,
  accessibilityLabel,
  literal = false,
}: {
  label: string;
  icon?: typeof Send;
  onPress: () => void;
  tone?: "primary" | "secondary" | "danger";
  expanded?: boolean;
  preferredFocus?: boolean;
  accessibilityLabel?: string;
  literal?: boolean;
}) {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const color = tone === "danger" ? colors.error : colors.accentLight;
  return (
    <FocusablePressable
      accessibilityLabel={accessibilityLabel ?? (literal ? label : t(label))}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      hasTVPreferredFocus={Platform.isTV && preferredFocus}
      style={[
        S.action,
        tone === "primary" && { backgroundColor: colors.accentHighlight },
      ]}
    >
      {Icon && <Icon size={15} color={color} strokeWidth={2.2} />}
      {literal ? (
        <Text style={[S.actionText, { color }]}>{label}</Text>
      ) : (
        <Message style={[S.actionText, { color }]} message={label} />
      )}
    </FocusablePressable>
  );
}

function HistoryScreenImpl({
  transfers,
  hasMoreHistory = false,
  loadingHistoryPage = false,
  onLoadMoreHistory,
  active = true,
  onRetry,
  onCancel,
  onClearHistory,
  onSendReceivedFiles,
  viewRequest = null,
}: HistoryScreenProps) {
  const { colors } = useTheme();
  const { t, count, rtl, language } = useLanguage();
  const direction = layoutDirection(rtl);
  const copyAlign = rtl ? S.rtlText : S.ltrText;
  // Keep device names physically right-aligned regardless of their script.
  // Android resolves relative text gravity against the native OS direction.
  const routeAlign = {
    ...copyAlign,
    direction: "ltr" as const,
    textAlign:
      rtl !== I18nManager.isRTL ? ("right" as const) : ("left" as const),
  };
  const localDate = (timestamp: number) => {
    if (
      language !== "ur" &&
      language !== "ar" &&
      language !== "fa" &&
      language !== "ps"
    )
      return formatDate(timestamp);
    const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (seconds < 10) return t("Just now");
    if (seconds < 60) return count("{count} seconds ago", seconds);
    if (seconds < 3600)
      return count("{count} minutes ago", Math.floor(seconds / 60));
    if (seconds < 86400)
      return count("{count} hours ago", Math.floor(seconds / 3600));
    return count("{count} days ago", Math.floor(seconds / 86400));
  };
  const routeCopy = (job: TransferJob) => {
    if (
      language !== "ur" &&
      language !== "ar" &&
      language !== "fa" &&
      language !== "ps"
    )
      return transferRouteLabel(job);
    if (job.fromDeviceName === "This Device")
      return t(
        job.status === "completed" ? "Sent to {device}" : "To {device}",
        { device: "\u2068" + job.toDeviceName + "\u2069" },
      );
    if (job.toDeviceName === "This Device")
      return t(
        job.status === "completed" ? "Received from {device}" : "From {device}",
        { device: "\u2068" + job.fromDeviceName + "\u2069" },
      );
    return transferRouteLabel(job);
  };
  const [, setRefreshing] = useState(false);
  const [expandedJob, setExpandedJob] = useState<string | null>(null);
  const [showCollections, setShowCollections] = useState(false);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [visibleLimit, setVisibleLimit] = useState(100);
  const searchCache = useRef(new WeakMap<TransferJob, string>());
  const [filter, setFilter] = useState<HistoryFilter>(
    viewRequest?.filter ?? "all",
  );
  const [collections, setCollections] = useState<TransferCollection[]>([]);
  const [reports, setReports] = useState<Record<string, IntegrityReport>>({});
  const reportRequests = useRef(new Set<string>());
  const reportWrites = useRef(Promise.resolve());
  const openedFileControl = useRef<string | null>(null);
  const [preferredControl, setPreferredControl] = useState<string | null>(null);
  const lastViewRequest = useRef(viewRequest);
  const list = useRef<FlatList<TransferJob>>(null);

  useEffect(() => {
    if (viewRequest === lastViewRequest.current) return;
    lastViewRequest.current = viewRequest;
    setFilter(viewRequest?.filter ?? "all");
    setQuery("");
    setExpandedJob(null);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [viewRequest]);

  useEffect(() => {
    if (!Platform.isTV) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && openedFileControl.current) {
        setPreferredControl(openedFileControl.current);
        openedFileControl.current = null;
      }
    });
    return () => subscription.remove();
  }, []);

  const restorePreviewFocus = (control: string) => {
    if (!Platform.isTV) return;
    setPreferredControl(null);
    openedFileControl.current = control;
  };

  const loadHistory = useCallback(async () => {
    setRefreshing(true);
    try {
      setCollections(await platformFeatureService.getCollections());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (Platform.isTV) return;
    const completed = transfers.filter(
      (job) =>
        job.status === "completed" && !reportRequests.current.has(job.id),
    );
    if (!completed.length) return;
    completed.forEach((job) => reportRequests.current.add(job.id));
    reportWrites.current = reportWrites.current.then(async () => {
      const updates: Record<string, IntegrityReport> = {};
      for (const job of completed) {
        try {
          updates[job.id] =
            await platformFeatureService.ensureIntegrityReport(job);
        } catch (error) {
          reportRequests.current.delete(job.id);
          console.warn("[History] Failed to load integrity report:", error);
        }
      }
      setReports((current) => ({ ...current, ...updates }));
    });
  }, [transfers]);

  useEffect(() => {
    setVisibleLimit(100);
  }, [filter, deferredQuery]);

  const filteredTransfers = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase();
    const matches = transfers.filter((job) => {
      const directionMatches =
        filter === "all" ||
        (filter === "sent" && job.fromDeviceName === "This Device") ||
        (filter === "received" && job.toDeviceName === "This Device") ||
        (filter === "active" && isActiveTransfer(job.status));
      if (!directionMatches) return false;
      if (!normalizedQuery) return true;
      let searchable = searchCache.current.get(job);
      if (searchable === undefined) {
        searchable = [
          ...(job.fileNames ?? []),
          job.fileName,
          job.fromDeviceName,
          job.toDeviceName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        searchCache.current.set(job, searchable);
      }
      return searchable.includes(normalizedQuery);
    });
    return matches.sort(
      (first, second) =>
        Number(isActiveTransfer(second.status)) -
        Number(isActiveTransfer(first.status)),
    );
  }, [filter, transfers, deferredQuery]);
  const visibleTransfers = useMemo(
    () => filteredTransfers.slice(0, visibleLimit),
    [filteredTransfers, visibleLimit],
  );
  // Filtered results may be sparse across pages. Continue only while History is visible.
  useEffect(() => {
    if (
      active &&
      hasMoreHistory &&
      !loadingHistoryPage &&
      filteredTransfers.length < visibleLimit &&
      (deferredQuery.trim() || filter !== "all")
    ) {
      void onLoadMoreHistory?.();
    }
  }, [
    active,
    hasMoreHistory,
    loadingHistoryPage,
    filteredTransfers.length,
    visibleLimit,
    deferredQuery,
    filter,
    onLoadMoreHistory,
  ]);

  const clearHistory = () => {
    Alert.alert(
      t("Clear transfer history?"),
      t("This only clears local history records. It does not delete files."),
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t("Clear"),
          style: "destructive",
          onPress: async () => {
            await onClearHistory();
          },
        },
      ],
    );
  };

  const toFileUri = (path: string): string => {
    if (path.startsWith("file://") || path.startsWith("content://")) {
      return path;
    }
    if (path.startsWith("/")) {
      return `file://${path}`;
    }
    return `file:///storage/emulated/0/${path.replace(/^\/+/, "")}`;
  };

  const handleJobPress = async (
    job: TransferJob,
    file?: TransferFileResult,
  ) => {
    if (!file && job.status !== "completed") return;
    try {
      const fileName = file?.name ?? job.fileNames?.[0] ?? job.fileName;
      if (!fileName) return;

      const report = reports[job.id];
      const mimeType = file?.mimeType ?? job.mimeType ?? "";
      const isReceived = job.toDeviceName === "This Device";

      const subfolder = mimeType.startsWith("image/")
        ? "Images"
        : mimeType.startsWith("video/")
          ? "Videos"
          : mimeType.startsWith("audio/")
            ? "Audio"
            : mimeType === "application/pdf" ||
                mimeType.startsWith("text/") ||
                /word|excel|powerpoint/.test(mimeType)
              ? "Documents"
              : "Others";

      const candidatePaths = file?.savedUri
        ? [file.savedUri]
        : [
            ...(job.fileResults ?? []).flatMap((file) =>
              file.savedUri ? [file.savedUri] : [],
            ),
            ...(job.savedFilePaths ?? []),
            ...(job.localFilePaths ?? []),
            ...(report?.savedPath && !report.savedPath.startsWith("file://")
              ? [report.savedPath]
              : report?.savedPath
                ? [report.savedPath]
                : []),
          ];

      const possibleUris = [
        ...candidatePaths.map(toFileUri),
        ...(!file && isReceived
          ? [
              `file:///storage/emulated/0/Download/CrossBeam/${subfolder}/${fileName}`,
              `file:///storage/emulated/0/Downloads/CrossBeam/${subfolder}/${fileName}`,
              `file:///sdcard/Download/CrossBeam/${subfolder}/${fileName}`,
              `file:///storage/emulated/0/Download/CrossBeam/${fileName}`,
              `file:///storage/emulated/0/Downloads/CrossBeam/${fileName}`,
            ]
          : []),
        ...(!file
          ? [
              `${FileSystem.documentDirectory}CrossBeam/${fileName}`,
              `${FileSystem.cacheDirectory}${fileName}`,
              `${FileSystem.documentDirectory}${fileName}`,
            ]
          : []),
      ];

      let foundUri: string | null = null;
      for (const uri of possibleUris) {
        try {
          if (uri.startsWith("content://")) {
            foundUri = uri;
            break;
          }
          const info = await FileSystem.getInfoAsync(uri);
          if (info.exists) {
            foundUri = uri;
            break;
          }
        } catch {
          continue;
        }
      }

      if (!foundUri) {
        openedFileControl.current = null;
        Alert.alert(t("File not found"), t("File moved or deleted."));
        return;
      }

      if (Platform.OS === "android") {
        try {
          const contentUri = foundUri.startsWith("content://")
            ? foundUri
            : await FileSystem.getContentUriAsync(foundUri);
          await nativeCrossBeam.openTransferFile(contentUri, mimeType);
          return;
        } catch {
          // Fall back to share sheet below.
        }
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(foundUri, {
          mimeType: mimeType || undefined,
        });
      } else {
        await Linking.openURL(foundUri);
      }
    } catch (err) {
      openedFileControl.current = null;
      console.warn(err);
      Alert.alert(t("Couldn't open file"), t("Try the Files app."));
    }
  };

  const brandedRefresh = useBrandedRefresh(loadHistory);
  return (
    <View style={[{ flex: 1 }, direction]}>
      <FlatList
        ref={list}
        style={{ flex: 1 }}
        nestedScrollEnabled
        scrollEnabled
        refreshControl={
          Platform.isTV ? undefined : (
            <RefreshControl
              refreshing={brandedRefresh.refreshing}
              onRefresh={() => void brandedRefresh.refresh()}
              // Keep the native pull gesture for responsive scrolling, but park
              // the system indicator offscreen. CrossBeam draws its own indicator.
              progressViewOffset={-1000}
              colors={["transparent"]}
              tintColor="transparent"
              progressBackgroundColor="transparent"
            />
          )
        }
        data={visibleTransfers}
        onEndReached={() => {
          if (!active) return;
          if (visibleLimit < filteredTransfers.length)
            setVisibleLimit((limit) => limit + 100);
          else if (hasMoreHistory && !loadingHistoryPage) {
            setVisibleLimit((limit) => limit + 100);
            void onLoadMoreHistory?.();
          }
        }}
        onEndReachedThreshold={0.5}
        keyExtractor={(job) => job.id}
        initialNumToRender={Platform.isTV ? 4 : 8}
        maxToRenderPerBatch={Platform.isTV ? 4 : 8}
        windowSize={Platform.isTV ? 3 : 7}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[S.container, direction]}
        ListHeaderComponent={
          <>
            <Message
              accessibilityRole="header"
              style={[S.title, { color: colors.textPrimary }, copyAlign]}
              message="History"
            />

            {transfers.length > 0 && (
              <View style={S.searchArea}>
                <View
                  style={[
                    S.searchBox,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                    },
                  ]}
                >
                  <Search
                    size={18}
                    color={colors.textMuted}
                    strokeWidth={2.3}
                  />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    accessibilityLabel={t("Search sharing history")}
                    placeholder={t("Search files or devices")}
                    placeholderTextColor={colors.textMuted}
                    style={[
                      S.searchInput,
                      {
                        color: colors.textPrimary,
                        textAlign: query ? "auto" : rtl ? "right" : "left",
                      },
                    ]}
                  />
                  {query !== "" && (
                    <FocusablePressable
                      accessibilityLabel={t("Clear search")}
                      onPress={() => setQuery("")}
                      style={S.clearSearch}
                    >
                      <X size={17} color={colors.textSecondary} />
                    </FocusablePressable>
                  )}
                </View>
                <View style={[S.filterRow, LTR_LAYOUT]}>
                  {HISTORY_FILTERS.filter(
                    (item) => item !== "active" || Platform.OS === "android",
                  ).map((item) => {
                    const selected = item === filter;
                    return (
                      <FocusablePressable
                        key={item}
                        accessibilityRole="tab"
                        accessibilityState={{ selected }}
                        onPress={() => {
                          setFilter(item);
                          setExpandedJob(null);
                        }}
                        style={[
                          S.filterChip,
                          {
                            backgroundColor: selected
                              ? colors.accentHighlight
                              : "transparent",
                          },
                        ]}
                      >
                        <Message
                          style={[
                            S.filterText,
                            {
                              color: selected
                                ? colors.accentLight
                                : colors.textSecondary,
                            },
                          ]}
                          message={item}
                        />
                      </FocusablePressable>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        }
        ListFooterComponent={
          <>
            {loadingHistoryPage && (
              <View style={{ padding: 16, alignItems: "center" }}>
                <CrossBeamActivity size={32} />
              </View>
            )}
            {filter === "all" &&
            !query.trim() &&
            (transfers.length > 0 || collections.length > 0) ? (
              <View style={S.footer}>
                <View style={S.actions}>
                  {collections.length > 0 && (
                    <HistoryAction
                      label="Saved groups"
                      icon={showCollections ? ChevronUp : Folder}
                      expanded={showCollections}
                      onPress={() => setShowCollections(!showCollections)}
                    />
                  )}
                  {transfers.length > 0 && (
                    <HistoryAction
                      label="Clear history"
                      icon={Trash2}
                      tone="danger"
                      onPress={clearHistory}
                    />
                  )}
                </View>
                {showCollections && collections.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {collections.map((collection) => (
                      <GlassCard
                        key={collection.id}
                        padding={SPACING.md}
                        style={S.collectionCard}
                      >
                        <View style={S.collectionHead}>
                          <Folder
                            size={18}
                            color={colors.accent}
                            strokeWidth={2.4}
                          />
                          <Text
                            style={[
                              S.collectionName,
                              { color: colors.textPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {collection.name}
                          </Text>
                        </View>
                        <Text
                          style={[
                            S.collectionMeta,
                            { color: colors.textSecondary },
                          ]}
                        >
                          {count(
                            "{count} files",
                            collection.fileNames.length,
                            {},
                            "{count} file",
                          )}{" "}
                          - {formatBytes(collection.totalBytes)}
                        </Text>
                        <Text style={[S.date, { color: colors.textMuted }]}>
                          {collection.lastSentAt
                            ? t("Last sent {date}", {
                                date: localDate(collection.lastSentAt),
                              })
                            : t("Created {date}", {
                                date: localDate(collection.createdAt),
                              })}
                        </Text>
                      </GlassCard>
                    ))}
                  </ScrollView>
                )}
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={
          transfers.length === 0 ? (
            <GlassCard animate>
              <View style={S.empty}>
                <FileText
                  size={34}
                  color={colors.accentLight}
                  strokeWidth={2.1}
                />
                <Text style={[S.emptyTitle, { color: colors.textPrimary }]}>
                  {t("No history yet")}
                </Text>
                <Text style={[S.emptyText, { color: colors.textSecondary }]}>
                  {t("Files you send or receive will appear here.")}
                </Text>
              </View>
            </GlassCard>
          ) : (
            <View style={S.empty}>
              <Text style={[S.emptyText, { color: colors.textSecondary }]}>
                {query.trim()
                  ? t("No matches. Try another file or device name.")
                  : filter === "active"
                    ? t("No active transfers.")
                    : filter === "sent"
                      ? t("No sent files yet.")
                      : t("No received files yet.")}
              </Text>
            </View>
          )
        }
        renderItem={({ item: job }) => {
          const active = isActiveTransfer(job.status);
          const received = job.toDeviceName === "This Device";
          const DirectionIcon = received ? ArrowDownLeft : ArrowUpRight;
          const color = statusColor(job.status, colors);
          const expanded = expandedJob === job.id;
          const verified = reports[job.id]?.verified ?? job.integrityVerified;
          const fileName = job.fileNames?.[0] ?? job.fileName ?? "Transfer";
          const fileCount = Math.max(
            1,
            job.fileNames?.length ?? 0,
            job.sourceFiles?.length ?? 0,
            job.fileResults?.length ?? 0,
          );
          const savedFiles = (job.fileResults ?? []).filter(
            (file): file is TransferFileResult & { savedUri: string } =>
              Boolean(file.savedUri),
          );
          const shareFiles = savedFiles.length
            ? savedFiles.map((file) => ({
                id: file.savedUri,
                name: file.name,
                uri: toFileUri(file.savedUri),
                sizeBytes: file.sizeBytes ?? 0,
                mimeType: file.mimeType,
              }))
            : job.status === "completed" && Platform.OS === "android"
              ? (job.sourceFiles ?? [])
              : [];
          const committedCount =
            job.fileResults?.filter((file) => file.status === "completed")
              .length ?? 0;
          const partial = committedCount > 0 && committedCount < fileCount;
          const canRetry = !active && Boolean(job.retryable && onRetry);
          const canShare = !active && shareFiles.length > 0;
          const canOpen =
            !active && (job.status === "completed" || savedFiles.length > 0);
          const canOpenBatch = canOpen && savedFiles.length > 1;
          const openPrimary =
            canOpen && !canOpenBatch && !canRetry && (received || !canShare);
          const sharePrimary =
            canShare && !canRetry && !canOpenBatch && !openPrimary;
          const showDetails = !active && !canOpenBatch;
          const toggleDetails = () => setExpandedJob(expanded ? null : job.id);
          const openFile = (file?: TransferFileResult, index?: number) => {
            restorePreviewFocus(job.id + ":open:" + (index ?? "primary"));
            void handleJobPress(job, file);
          };
          const statusLabel = transferPhaseLabel(job);
          const progressMatch = /^(Sending|Receiving) · (\d+)%$/.exec(
            statusLabel,
          );
          const statusCopy = progressMatch
            ? t(`${progressMatch[1]} · {progress}%`, {
                progress: Number(progressMatch[2]),
              })
            : received && job.status === "completed"
              ? language === "ur" ||
                language === "ar" ||
                language === "fa" ||
                language === "ps"
                ? t("File saved")
                : t(statusLabel)
              : t(statusLabel);
          const progress = Math.min(100, Math.max(0, job.progress));
          return (
            <GlassCard padding={SPACING.md} accentBorder={active}>
              <View style={S.item}>
                <View
                  style={[
                    S.directionIcon,
                    { backgroundColor: colors.accentHighlight },
                  ]}
                >
                  {active ? (
                    <TransferActivity job={job} size={23} />
                  ) : job.status === "completed" ? (
                    <TransferSuccessMark
                      animate={Date.now() - job.updatedAt < 5000}
                    />
                  ) : (
                    <DirectionIcon
                      size={19}
                      color={colors.accentLight}
                      strokeWidth={2.4}
                    />
                  )}
                </View>
                <View style={S.itemCopy}>
                  <Text
                    style={[
                      S.name,
                      {
                        color: colors.textPrimary,
                        writingDirection: "auto",
                        textAlign: "auto",
                      },
                    ]}
                    numberOfLines={2}
                  >
                    {fileName}
                  </Text>
                  <Text
                    style={[
                      S.route,
                      routeAlign,
                      { color: colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {routeCopy(job)}
                  </Text>
                  <View style={S.metadata}>
                    {(received || job.status !== "completed") && (
                      <Text style={[S.statusText, { color }]}>
                        {statusCopy}
                      </Text>
                    )}
                    <Text style={[S.metaText, { color: colors.textMuted }]}>
                      {[
                        fileCount > 1 &&
                          count("{count} files", fileCount, {}, "{count} file"),
                        formatBytes(job.sizeBytes),
                        localDate(job.updatedAt),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </View>
                </View>
              </View>
              {job.status === "in-progress" && (
                <View
                  accessibilityRole="progressbar"
                  accessibilityLabel={t("Transfer progress")}
                  accessibilityValue={{ min: 0, max: 100, now: progress }}
                  style={[
                    S.progressTrack,
                    LTR_LAYOUT,
                    { backgroundColor: colors.surfaceHover },
                  ]}
                >
                  <View
                    style={[
                      S.progressFill,
                      {
                        width: (progress + "%") as `${number}%`,
                        backgroundColor: colors.accent,
                      },
                    ]}
                  />
                </View>
              )}
              {job.errorMessage && (
                <Text
                  style={[
                    S.extraLine,
                    routeAlign,
                    { color: colors.textSecondary },
                  ]}
                >
                  {t(transferErrorSummary(job.errorMessage))}
                </Text>
              )}
              {partial && !active && (
                <Text
                  style={[
                    S.extraLine,
                    routeAlign,
                    { color: colors.textSecondary },
                  ]}
                >
                  {t(
                    received
                      ? "{committed} of {total} files saved"
                      : "{committed} of {total} files sent",
                    { committed: committedCount, total: fileCount },
                  )}
                </Text>
              )}
              <View style={S.rowActions}>
                {canRetry && (
                  <HistoryAction
                    label={partial ? "Retry remaining" : "Retry"}
                    icon={RefreshCcw}
                    tone="primary"
                    onPress={() => onRetry?.(job.id)}
                  />
                )}
                {canOpenBatch && (
                  <HistoryAction
                    label={expanded ? "Hide files" : "View files"}
                    icon={expanded ? ChevronUp : Folder}
                    expanded={expanded}
                    tone={canRetry ? "secondary" : "primary"}
                    onPress={toggleDetails}
                  />
                )}
                {openPrimary && (
                  <HistoryAction
                    label="Open"
                    icon={Folder}
                    tone="primary"
                    accessibilityLabel={t("Open {file}", {
                      file: savedFiles[0]?.name ?? fileName,
                    })}
                    preferredFocus={
                      preferredControl === job.id + ":open:primary"
                    }
                    onPress={() => openFile(savedFiles[0])}
                  />
                )}
                {canShare && (
                  <HistoryAction
                    label={
                      received
                        ? Platform.isTV
                          ? "Send back"
                          : "Send"
                        : "Send again"
                    }
                    icon={Send}
                    tone={sharePrimary ? "primary" : "secondary"}
                    onPress={() => onSendReceivedFiles(shareFiles)}
                  />
                )}
                {active && onCancel && (
                  <HistoryAction
                    label="Cancel"
                    accessibilityLabel={t("Cancel transfer")}
                    tone="danger"
                    onPress={() => onCancel(job.id)}
                  />
                )}
                {showDetails && (
                  <HistoryAction
                    label="Details"
                    icon={expanded ? ChevronUp : ChevronDown}
                    expanded={expanded}
                    onPress={toggleDetails}
                  />
                )}
              </View>
              {expanded && !active && (
                <View style={[S.details, { borderColor: colors.border }]}>
                  {verified && (
                    <Text style={[S.metaText, { color: colors.success }]}>
                      {t("SHA-256 verified")}
                    </Text>
                  )}
                  {canOpen &&
                    !openPrimary &&
                    (savedFiles.length > 0 ? (
                      savedFiles.map((file, index) => (
                        <HistoryAction
                          key={file.savedUri}
                          label={file.name}
                          literal
                          icon={Folder}
                          accessibilityLabel={t("Open {file}", {
                            file: file.name,
                          })}
                          preferredFocus={
                            preferredControl === job.id + ":open:" + index
                          }
                          onPress={() => openFile(file, index)}
                        />
                      ))
                    ) : (
                      <HistoryAction
                        label="Open file"
                        icon={Folder}
                        preferredFocus={
                          preferredControl === job.id + ":open:primary"
                        }
                        onPress={() => openFile()}
                      />
                    ))}
                  {!verified && (!canOpen || openPrimary) && (
                    <Text style={[S.metaText, { color: colors.textSecondary }]}>
                      {new Date(job.updatedAt).toLocaleString(language)}
                    </Text>
                  )}
                </View>
              )}
            </GlassCard>
          );
        }}
      />
      {brandedRefresh.indicator}
    </View>
  );
}

import { tvSize } from "@/theme/tv";

export const HistoryScreen = React.memo(HistoryScreenImpl);

const S = StyleSheet.create({
  rtlText: { textAlign: "right", writingDirection: "rtl" },
  ltrText: { textAlign: "left", writingDirection: "ltr" },
  container: { gap: SPACING.sm, paddingBottom: SPACING.lg },
  title: {
    fontSize: tvSize(FONT_SIZE.xxl, 36),
    fontWeight: "800",
    marginBottom: SPACING.md,
  },
  searchArea: { gap: SPACING.xs, marginBottom: SPACING.sm },
  searchBox: {
    minHeight: tvSize(46, 54),
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    paddingStart: SPACING.md,
    paddingEnd: SPACING.xs,
  },
  searchInput: {
    flex: 1,
    minHeight: tvSize(44, 54),
    fontSize: tvSize(FONT_SIZE.base, 20),
    paddingVertical: 0,
  },
  clearSearch: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  filterChip: {
    flexGrow: 1,
    minHeight: tvSize(44, 54),
    alignItems: "center",
    justifyContent: "center",
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
  },
  filterText: {
    fontSize: tvSize(FONT_SIZE.sm, 18),
    fontWeight: "700",
    textAlign: "center",
    textTransform: "capitalize",
  },
  item: { flexDirection: "row", alignItems: "flex-start", gap: SPACING.md },
  directionIcon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  itemCopy: { flex: 1, minWidth: 0, gap: SPACING.xs },
  name: { fontSize: tvSize(FONT_SIZE.base, 20), fontWeight: "800" },
  route: { alignSelf: "stretch", fontSize: tvSize(FONT_SIZE.sm, 18) },
  metadata: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: SPACING.sm,
    rowGap: SPACING.xs,
  },
  metaText: { fontSize: tvSize(FONT_SIZE.xs, 15) },
  statusText: { fontSize: tvSize(FONT_SIZE.xs, 15), fontWeight: "800" },
  progressTrack: {
    height: 4,
    borderRadius: RADIUS.full,
    marginTop: SPACING.md,
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: RADIUS.full },
  extraLine: {
    alignSelf: "stretch",
    marginTop: SPACING.sm,
    fontSize: tvSize(FONT_SIZE.sm, 18),
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  rowActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  action: {
    minHeight: tvSize(44, 54),
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    maxWidth: "100%",
  },
  actionText: {
    fontSize: tvSize(FONT_SIZE.sm, 18),
    fontWeight: "700",
    flexShrink: 1,
  },
  details: {
    alignItems: "flex-start",
    gap: SPACING.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
  },
  footer: { marginTop: SPACING.md, gap: SPACING.sm },
  collectionCard: { width: 220, marginEnd: SPACING.sm },
  collectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  collectionName: {
    flex: 1,
    fontSize: tvSize(FONT_SIZE.base, 20),
    fontWeight: "800",
  },
  collectionMeta: { fontSize: tvSize(FONT_SIZE.sm, 18), marginTop: SPACING.xs },
  date: { fontSize: tvSize(FONT_SIZE.xs, 15), marginTop: SPACING.xs },
  empty: {
    alignItems: "center",
    gap: SPACING.sm,
    paddingVertical: SPACING.xxl,
  },
  emptyTitle: { fontSize: tvSize(FONT_SIZE.lg, 24), fontWeight: "800" },
  emptyText: {
    textAlign: "center",
    fontSize: tvSize(FONT_SIZE.sm, 18),
    lineHeight: tvSize(20, 26),
    maxWidth: 280,
  },
});
