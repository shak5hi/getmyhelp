import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Image, ScrollView, ActivityIndicator, RefreshControl, StyleSheet, Modal, Pressable, ImageURISource } from "react-native";
import { Text } from "../components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { getAttendanceHistory, AttendanceStatus } from "../src/api/attendanceApi";
import { mediaSource } from "../src/media";
import { radii, spacing, fonts } from "../constants/tokens";
import { useTheme } from "../src/ThemeContext";
import { useFeatureGuard } from "../src/useFeatureGuard";
import { MODULES } from "../src/featureRegistry";
import { Theme } from "../constants/themes";
import { EmptyState } from "../components/ui/EmptyState";
import { T, useT } from "../src/useT";

interface AttendanceRecord {
  date: string;
  status: AttendanceStatus;
  marked_at: string | null;
  photo_url: string | null;
  provider?: {
    first_name: string;
    last_name?: string | null;
    profile_image?: string | null;
  };
}

interface HistoryData {
  month: string;
  total_present: number;
  total_absent: number;
  total_late: number;
  attendance_pct: number;
  records: AttendanceRecord[];
}

const monthKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

const statusColor = (status: AttendanceStatus, t: Theme) =>
  status === "absent" ? t.danger : status === "late" ? t.warning : t.success;

const formatDate = (iso: string, t: T) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(t.locale, { day: "numeric", month: "short", weekday: "short" });
};

const STATUS_KEY = { present: "attendance.statusPresent", absent: "attendance.statusAbsent", late: "attendance.statusLate" } as const;

export default function AttendanceHistoryScreen() {
  useFeatureGuard(MODULES.attendance);
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const t = useT();
  const [data, setData] = useState<HistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const month = monthKey();

  const load = useCallback(async () => {
    try {
      const res = await getAttendanceHistory(month);
      setData(res?.data ?? null);
    } catch (err) {
      console.log("Attendance history error:", err);
      setData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const [viewing, setViewing] = useState<ImageURISource | null>(null);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  const records = data?.records ?? [];

  return (
    <>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Summary */}
      <View style={styles.summaryCard}>
        <View style={styles.pctBlock}>
          <Text style={styles.pctValue}>{Math.round(data?.attendance_pct ?? 0)}%</Text>
          <Text style={styles.pctLabel}>{t("attendance.attendance")}</Text>
        </View>
        <View style={styles.statsBlock}>
          <Stat label={t("attendance.present")} value={data?.total_present ?? 0} color={theme.success} />
          <Stat label={t("attendance.absent")} value={data?.total_absent ?? 0} color={theme.danger} />
          <Stat label={t("attendance.late")} value={data?.total_late ?? 0} color={theme.warning} />
        </View>
      </View>

      {records.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title={t("attendance.emptyTitle")}
          message={t("attendance.emptyText")}
        />
      ) : (
        records.map((rec, i) => {
          const img = mediaSource(rec.provider?.profile_image);
          return (
            <View key={`${rec.date}-${i}`} style={styles.recordRow}>
              {img ? (
                <Image source={img} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Ionicons name="person" size={16} color={theme.accent} />
                </View>
              )}
              <View style={styles.recordInfo}>
                <Text style={styles.recordDate}>{formatDate(rec.date, t)}</Text>
                {rec.provider && (
                  <Text style={styles.recordProvider} numberOfLines={1}>
                    {rec.provider.first_name} {rec.provider.last_name || ""}
                  </Text>
                )}
              </View>
              {rec.photo_url ? (
                <Pressable
                  onPress={() => setViewing(mediaSource(rec.photo_url))}
                  hitSlop={6}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={t("attendance.openPhoto", { date: formatDate(rec.date, t) })}
                >
                  <Image source={mediaSource(rec.photo_url)!} style={styles.proof} />
                </Pressable>
              ) : null}
              <View style={[styles.statusPill, { backgroundColor: `${statusColor(rec.status, theme)}1A` }]}>
                <Text style={[styles.statusText, { color: statusColor(rec.status, theme) }]}>
                  {STATUS_KEY[rec.status as keyof typeof STATUS_KEY] ? t(STATUS_KEY[rec.status as keyof typeof STATUS_KEY]) : String(rec.status).toUpperCase()}
                </Text>
              </View>
            </View>
          );
        })
      )}

      <View style={{ height: 32 }} />
    </ScrollView>

    {/* The proof photo, full screen. Tap anywhere (or Back) to close. */}
    <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
      <Pressable style={styles.viewer} onPress={() => setViewing(null)} accessibilityLabel={t("attendance.closePhoto")}>
        {viewing && <Image source={viewing} style={styles.viewerImg} resizeMode="contain" />}
        <View style={styles.viewerClose}>
          <Ionicons name="close" size={22} color="#FFFFFF" />
        </View>
      </Pressable>
    </Modal>
    </>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: t.bg,
  },
  content: {
    padding: spacing.lg,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.bg,
  },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: t.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: t.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  pctBlock: {
    alignItems: "center",
    paddingRight: spacing.lg,
    marginRight: spacing.lg,
    borderRightWidth: 1,
    borderRightColor: t.divider,
  },
  pctValue: {
    fontSize: 28,
    fontFamily: fonts.displayExtrabold,
    color: t.accent,
  },
  pctLabel: {
    fontSize: 12,
    color: t.textSecondary,
    fontFamily: fonts.displaySemibold,
  },
  statsBlock: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  stat: {
    alignItems: "center",
  },
  statValue: {
    fontSize: 20,
    fontFamily: fonts.displayExtrabold,
  },
  statLabel: {
    fontSize: 12,
    color: t.textSecondary,
    fontFamily: fonts.displaySemibold,
    marginTop: 2,
  },
  recordRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: t.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: t.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  avatarFallback: {
    backgroundColor: t.accentTint,
    alignItems: "center",
    justifyContent: "center",
  },
  recordInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  recordDate: {
    fontSize: 14,
    fontFamily: fonts.displayBold,
    color: t.text,
  },
  recordProvider: {
    fontSize: 12,
    color: t.textSecondary,
    marginTop: 2,
  },
  viewer: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", alignItems: "center", justifyContent: "center" },
  viewerImg: { width: "92%", height: "75%" },
  viewerClose: {
    position: "absolute",
    top: 56,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  proof: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    marginRight: spacing.sm,
  },
  statusPill: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
  },
  statusText: {
    fontSize: 11,
    fontFamily: fonts.displayExtrabold,
    letterSpacing: 0.3,
  },
});
