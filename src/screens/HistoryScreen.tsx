import React, {
  useCallback,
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
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  CheckCircle2,
  Clock3,
  FileText,
  Folder,
  Gauge,
  Search,
  Send,
  Trash2,
  XCircle,
  RefreshCcw,
} from "lucide-react-native";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";

import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/hooks/useTheme";
import { FocusablePressable } from "@/components/FocusablePressable";
import { MotionView } from "@/components/MotionView";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { SelectedFile, TransferFileResult, TransferJob } from "@/types/domain";
import { formatBytes, formatDate } from "@/utils/helpers";
import { FONT_SIZE, RADIUS, SPACING } from "@/theme/colors";
import {
  transferPhaseLabel,
  transferRouteLabel,
  transferStatusLabel,
} from "@/utils/transferCopy";
import { isActiveTransfer } from "@/utils/transferProgress";
import { TransferActivity } from "@/components/CrossBeamActivity";
import { transferErrorSummary } from "@/utils/userMessage";
import {
  IntegrityReport,
  platformFeatureService,
  TransferCollection,
} from "@/services/platformFeatureService";

type HistoryScreenProps = {
  transfers: TransferJob[];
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
  return colors.accent;
};

const statusIcon = (status: TransferJob["status"]) => {
  if (status === "completed") return CheckCircle2;
  if (status === "failed" || status === "cancelled" || status === "rejected")
    return XCircle;
  return Clock3;
};

const HISTORY_FILTERS = ["all", "sent", "received", "active"] as const;
type HistoryFilter = (typeof HISTORY_FILTERS)[number];

export function HistoryScreen({
  transfers,
  onRetry,
  onCancel,
  onClearHistory,
  onSendReceivedFiles,
  viewRequest = null,
}: HistoryScreenProps) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [expandedFiles, setExpandedFiles] = useState<string | null>(null);
  const [query, setQuery] = useState("");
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

  const filteredTransfers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return transfers.filter((job) => {
      const directionMatches =
        filter === "all" ||
        (filter === "sent" && job.fromDeviceName === "This Device") ||
        (filter === "received" && job.toDeviceName === "This Device") ||
        (filter === "active" && isActiveTransfer(job.status));
      const searchMatches =
        normalizedQuery.length === 0 ||
        [
          ...(job.fileNames ?? []),
          job.fileName,
          job.fromDeviceName,
          job.toDeviceName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);
      return directionMatches && searchMatches;
    });
  }, [filter, transfers, query]);

  const clearHistory = () => {
    Alert.alert(
      "Clear transfer history?",
      "This only clears local history records. It does not delete files.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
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
        Alert.alert("File not found", "File moved or deleted.");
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
      Alert.alert("Couldn't open file", "Try the Files app.");
    }
  };

  return (
    <FlatList
      ref={list}
      data={filteredTransfers}
      keyExtractor={(job) => job.id}
      initialNumToRender={Platform.isTV ? 4 : 8}
      maxToRenderPerBatch={Platform.isTV ? 4 : 8}
      windowSize={Platform.isTV ? 3 : 7}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={S.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={loadHistory}
          tintColor={colors.accent}
        />
      }
      ListHeaderComponent={
        <>
          <View style={S.header}>
            <View style={S.headerCopy}>
              <Text style={[S.title, { color: colors.textPrimary }]}>
                Sharing history
              </Text>
              <Text style={[S.subtitle, { color: colors.textSecondary }]}>
                Files you've sent and received.
              </Text>
            </View>
            {transfers.length > 0 && (
              <FocusablePressable
                onPress={clearHistory}
                style={[S.clearButton, { borderColor: `${colors.error}44` }]}
              >
                <Trash2 size={16} color={colors.error} strokeWidth={2.2} />
                <Text style={[S.clearText, { color: colors.error }]}>
                  Clear
                </Text>
              </FocusablePressable>
            )}
          </View>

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
                <Search size={18} color={colors.textMuted} strokeWidth={2.3} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search files or devices..."
                  placeholderTextColor={colors.textMuted}
                  style={[S.searchInput, { color: colors.textPrimary }]}
                />
              </View>
              <View style={S.filterRow}>
                {HISTORY_FILTERS.filter(
                  (item) => item !== "active" || Platform.OS === "android",
                ).map((item) => {
                  const active = item === filter;
                  return (
                    <FocusablePressable
                      key={item}
                      onPress={() => setFilter(item)}
                      style={[
                        S.filterChip,
                        {
                          backgroundColor: active
                            ? colors.accent
                            : colors.surfaceHover,
                          borderColor: active ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          S.filterText,
                          { color: active ? "#FFFFFF" : colors.textSecondary },
                        ]}
                      >
                        {item}
                      </Text>
                    </FocusablePressable>
                  );
                })}
              </View>
            </View>
          )}

          {collections.length > 0 && (
            <View style={S.collectionStrip}>
              <Text style={[S.listHeader, { color: colors.textMuted }]}>
                SAVED GROUPS
              </Text>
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
                      {collection.fileNames.length} files -{" "}
                      {formatBytes(collection.totalBytes)}
                    </Text>
                    <Text style={[S.date, { color: colors.textMuted }]}>
                      {collection.lastSentAt
                        ? `Last sent ${formatDate(collection.lastSentAt)}`
                        : `Created ${formatDate(collection.createdAt)}`}
                    </Text>
                  </GlassCard>
                ))}
              </ScrollView>
            </View>
          )}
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
                No history yet
              </Text>
              <Text style={[S.emptyText, { color: colors.textSecondary }]}>
                Files you send or receive will appear here.
              </Text>
            </View>
          </GlassCard>
        ) : (
          <GlassCard>
            <Text style={[S.emptyText, { color: colors.textSecondary }]}>
              Nothing matches your search.
            </Text>
          </GlassCard>
        )
      }
      renderItem={({ item: job }) => {
        const color = statusColor(job.status, colors);
        const Icon = statusIcon(job.status);
        const isExpanded = expandedFiles === job.id;
        const verified = reports[job.id]?.verified ?? job.integrityVerified;
        const receivedFiles = (job.fileResults ?? []).flatMap((file) =>
          file.savedUri
            ? [
                {
                  id: file.savedUri,
                  name: file.name,
                  uri: toFileUri(file.savedUri),
                  sizeBytes: file.sizeBytes ?? 0,
                  mimeType: file.mimeType,
                },
              ]
            : [],
        );
        const committedCount =
          job.fileResults?.filter((file) => file.status === "completed")
            .length ?? 0;
        const fileCount = job.sourceFiles?.length ?? job.fileNames.length;
        const partial = committedCount > 0 && committedCount < fileCount;
        const shareFiles =
          receivedFiles.length > 0
            ? receivedFiles
            : job.status === "completed"
              ? (job.sourceFiles ?? [])
              : [];
        const rowControl = `${job.id}:row`;
        return (
          <GlassCard key={job.id} padding={SPACING.md}>
            <FocusablePressable
              hasTVPreferredFocus={
                Platform.isTV && preferredControl === rowControl
              }
              onPress={() => {
                restorePreviewFocus(rowControl);
                void handleJobPress(job);
              }}
              disabled={job.status !== "completed"}
              style={S.item}
            >
              <View style={[S.statusIcon, { backgroundColor: `${color}1F` }]}>
                <Icon size={20} color={color} strokeWidth={2.4} />
              </View>
              <View style={S.itemCopy}>
                <Text
                  style={[S.name, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {job.fileNames?.join(", ") || job.fileName || "Transfer"}
                </Text>
                <Text
                  style={[S.route, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {transferRouteLabel(job)} · {formatBytes(job.sizeBytes)}
                </Text>
                <Text style={[S.date, { color: colors.textMuted }]}>
                  {formatDate(job.updatedAt)}
                </Text>
                {verified && (
                  <View style={S.integrityRow}>
                    <Gauge size={12} color={colors.success} strokeWidth={2.5} />
                    <Text
                      style={[S.integrityText, { color: colors.success }]}
                      numberOfLines={1}
                    >
                      SHA-256 verified
                    </Text>
                  </View>
                )}
              </View>
              <View
                style={[
                  S.statusPill,
                  {
                    backgroundColor: `${color}18`,
                    borderColor: `${color}44`,
                  },
                ]}
              >
                {isActiveTransfer(job.status) && (
                  <TransferActivity job={job} size={17} />
                )}
                <Text style={[S.statusText, { color }]}>
                  {Platform.OS === "android" || isActiveTransfer(job.status)
                    ? transferPhaseLabel(job)
                    : transferStatusLabel(job.status)}
                </Text>
              </View>
            </FocusablePressable>
            {job.errorMessage && (
              <Text style={[S.route, { color: colors.textSecondary }]}>
                {transferErrorSummary(job.errorMessage)}
              </Text>
            )}
            {Platform.OS === "android" && partial && (
              <Text style={[S.route, { color: colors.textSecondary }]}>
                {`${committedCount} of ${fileCount} files saved`}
              </Text>
            )}
            {receivedFiles.length > 1 && (
              <FocusablePressable
                accessibilityState={{ expanded: isExpanded }}
                onPress={() => setExpandedFiles(isExpanded ? null : job.id)}
                style={[S.retryButton, { borderColor: colors.borderStrong }]}
              >
                <Text style={[S.retryText, { color: colors.accent }]}>
                  {isExpanded
                    ? "Hide files"
                    : `Show ${receivedFiles.length} files`}
                </Text>
              </FocusablePressable>
            )}
            {(receivedFiles.length === 1 || isExpanded) && (
              <MotionView
                animate={receivedFiles.length > 1}
                animateExit={receivedFiles.length > 1}
              >
                {job.fileResults?.map(
                  (file, index) =>
                    file.savedUri && (
                      <FocusablePressable
                        key={index}
                        hasTVPreferredFocus={
                          Platform.isTV &&
                          preferredControl === `${job.id}:file:${index}`
                        }
                        accessibilityLabel={`Open ${file.name}`}
                        onPress={() => {
                          restorePreviewFocus(`${job.id}:file:${index}`);
                          void handleJobPress(job, file);
                        }}
                        style={[
                          S.retryButton,
                          { borderColor: colors.borderStrong },
                        ]}
                      >
                        <Folder size={14} color={colors.accent} />
                        <Text
                          style={[S.retryText, { color: colors.accent }]}
                          numberOfLines={1}
                        >
                          {Platform.OS === "android"
                            ? `Open ${file.name}`
                            : file.name}
                        </Text>
                      </FocusablePressable>
                    ),
                )}
              </MotionView>
            )}
            {Platform.OS === "android" &&
              job.status === "completed" &&
              receivedFiles.length === 0 && (
                <FocusablePressable
                  hasTVPreferredFocus={
                    Platform.isTV && preferredControl === `${job.id}:open`
                  }
                  onPress={() => {
                    restorePreviewFocus(`${job.id}:open`);
                    void handleJobPress(job);
                  }}
                  style={[S.retryButton, { borderColor: colors.borderStrong }]}
                >
                  <Folder size={14} color={colors.accent} />
                  <Text style={[S.retryText, { color: colors.accent }]}>
                    Open file
                  </Text>
                </FocusablePressable>
              )}
            {(Platform.OS === "android"
              ? shareFiles.length > 0
              : receivedFiles.length > 0) && (
              <FocusablePressable
                onPress={() =>
                  onSendReceivedFiles(
                    Platform.OS === "android" ? shareFiles : receivedFiles,
                  )
                }
                style={[S.retryButton, { borderColor: colors.borderStrong }]}
              >
                <Send size={14} color={colors.accent} />
                <Text style={[S.retryText, { color: colors.accent }]}>
                  {Platform.isTV
                    ? "Send back"
                    : Platform.OS === "android"
                      ? "Share again"
                      : receivedFiles.length === 1
                        ? "Send received file"
                        : `Send ${receivedFiles.length} received files`}
                </Text>
              </FocusablePressable>
            )}
            {job.retryable && onRetry && (
              <FocusablePressable
                onPress={() => onRetry(job.id)}
                style={[S.retryButton, { borderColor: colors.borderStrong }]}
              >
                <RefreshCcw size={14} color={colors.accent} />
                <Text style={[S.retryText, { color: colors.accent }]}>
                  {Platform.OS === "android" && partial
                    ? "Retry remaining files"
                    : "Try again"}
                </Text>
              </FocusablePressable>
            )}
            {onCancel && isActiveTransfer(job.status) && (
              <FocusablePressable
                onPress={() => onCancel(job.id)}
                style={[S.retryButton, { borderColor: colors.borderStrong }]}
              >
                <Text style={[S.retryText, { color: colors.error }]}>
                  Cancel transfer
                </Text>
              </FocusablePressable>
            )}
          </GlassCard>
        );
      }}
    />
  );
}

const S = StyleSheet.create({
  container: { gap: SPACING.md, paddingBottom: SPACING.md },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: SPACING.md,
  },
  headerCopy: { flex: 1, gap: SPACING.xs },
  title: { fontSize: FONT_SIZE.xxl, fontWeight: "800" },
  subtitle: { fontSize: FONT_SIZE.sm, lineHeight: 20 },
  clearButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
  },
  clearText: { fontSize: FONT_SIZE.sm, fontWeight: "800" },
  searchArea: { gap: SPACING.sm },
  collectionStrip: { gap: SPACING.sm },
  listHeader: { fontSize: FONT_SIZE.xs, fontWeight: "900", letterSpacing: 1.2 },
  collectionCard: { width: 220, marginRight: SPACING.sm },
  collectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  collectionName: { flex: 1, fontSize: FONT_SIZE.base, fontWeight: "900" },
  collectionMeta: {
    fontSize: FONT_SIZE.sm,
    fontWeight: "700",
    marginTop: SPACING.sm,
  },
  searchBox: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  searchInput: {
    flex: 1,
    fontSize: FONT_SIZE.base,
    fontWeight: "600",
    paddingVertical: 0,
  },
  filterRow: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  filterChip: {
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  filterText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: "900",
    textTransform: "capitalize",
  },
  list: { gap: SPACING.sm },
  item: { flexDirection: "row", alignItems: "center", gap: SPACING.md },
  statusIcon: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  itemCopy: { flex: 1, minWidth: 0 },
  name: { fontSize: FONT_SIZE.base, fontWeight: "800" },
  route: { fontSize: FONT_SIZE.sm, marginTop: 3 },
  date: { fontSize: FONT_SIZE.xs, marginTop: 5, fontWeight: "700" },
  integrityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  integrityText: { fontSize: 10, fontWeight: "900" },
  retryButton: {
    alignSelf: "flex-end",
    marginTop: SPACING.sm,
    minHeight: 36,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  retryText: { fontSize: FONT_SIZE.xs, fontWeight: "900" },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    alignSelf: "flex-start",
  },
  statusText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: "800",
    textTransform: "capitalize",
  },
  empty: {
    alignItems: "center",
    gap: SPACING.sm,
    paddingVertical: SPACING.xxl,
  },
  emptyTitle: { fontSize: FONT_SIZE.lg, fontWeight: "800" },
  emptyText: {
    textAlign: "center",
    fontSize: FONT_SIZE.sm,
    lineHeight: 20,
    maxWidth: 280,
  },
});
