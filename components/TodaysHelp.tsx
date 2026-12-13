import React, { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { View, Image, TouchableOpacity, ActivityIndicator, StyleSheet } from "react-native";
import { Text } from "./ui/Text";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import ProviderProfileSheet from "./ProviderProfileSheet";
import {
  getTodaysProviders,
  markAttendance,
  normalizeStatus,
  AttendanceStatus,
  AttendancePhoto,
  TodayProvider,
} from "../src/api/attendanceApi";
import { mediaSource } from "../src/media";
import { formatSchedule } from "../src/schedule";
import { fonts } from "../constants/tokens";
import { useTheme } from "../src/ThemeContext";
import { useForegroundRefresh } from "../src/useForegroundRefresh";
import { Theme } from "../constants/themes";
import { appAlert } from "../src/appAlert";
import { useT } from "../src/useT";

// The API's days_of_week is 0=Sun…6=Sat — the same indexing as JS getDay().
// (Confirmed against real data: a maid scheduled Saturday comes back as [6].)
const todayIndex = () => new Date().getDay();

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Parse an ISO date to local midnight, for calendar-day comparison. Returns
// null for a missing or unparseable value (caller then ignores that bound).
const dayFrom = (iso?: string | null): Date | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * Is this assignment actually due today?
 *
 * Each assignment carries the weekdays the maid is scheduled to come AND a
 * [start_date, end_date] validity window. Two independent reasons a provider is
 * NOT due today:
 *   1. today's weekday isn't in `days_of_week`
 *   2. today is outside the assignment's window — the common case, because the
 *      backend doesn't reliably move `status` off 'active' when an assignment
 *      lapses, so an engagement that ended weeks ago still comes down the wire.
 *
 * Fail-open per-bound: a missing/empty schedule shows every day, and a
 * missing/unparseable date bound is simply not enforced. The server list stays
 * authoritative — this is a second line of defence.
 */
export const isScheduledToday = (item: TodayProvider): boolean => {
  if (!item.assignment_id) return false;

  const days = item.days_of_week;
  const weekdayOk = !Array.isArray(days) || days.length === 0 || days.includes(todayIndex());
  if (!weekdayOk) return false;

  const today = startOfToday();
  const start = dayFrom(item.start_date);
  if (start && start > today) return false;
  const end = dayFrom(item.end_date);
  if (end && end < today) return false;

  return true;
};

/**
 * The proof photo for "present". `null` = no photo possible (no camera
 * permission, or the camera failed), so mark without one; `"cancelled"` = the
 * resident backed out of the camera, so don't mark at all.
 */
const capturePhoto = async (): Promise<AttendancePhoto | null | "cancelled"> => {
  try {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
    const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (res.canceled) return "cancelled";
    const asset = res.assets?.[0];
    if (!asset) return null;
    return { uri: asset.uri, name: asset.fileName ?? undefined, type: asset.mimeType ?? undefined };
  } catch {
    return null;
  }
};

export default function TodaysHelp() {
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  const t = useT();
  // Profile + rating sheet for whoever the resident taps.
  const [sheet, setSheet] = useState<{
    providerId: string;
    assignmentId: string | null;
    coveringFor: string | null;
  } | null>(null);
  const statusColor = (status: AttendanceStatus) =>
    status === "absent" ? theme.danger : status === "late" ? theme.warning : theme.success;
  const statusTint = (status: AttendanceStatus) =>
    status === "absent" ? theme.dangerTint : status === "late" ? theme.warningTint : theme.successTint;
  const statusLabel = (status: AttendanceStatus) =>
    t(status === "present" ? "helpers.present" : status === "absent" ? "helpers.absent" : "helpers.late");

  const [items, setItems] = useState<TodayProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const res = await getTodaysProviders();
      const all: TodayProvider[] = Array.isArray(res?.data) ? res.data : [];

      // Only the maids actually due today — see isScheduledToday.
      //
      // Both the maid on leave and her stand-in are shown. Hiding the absent one
      // would leave the resident wondering why a stranger is at the door; naming
      // her, and naming who is covering, is the whole point.
      const list = all.filter(isScheduledToday);
      // Guard against duplicate assignment rows for the same maid: collapse to
      // one card per provider so a backend duplicate can't show twice (or let
      // attendance be marked twice for one person). Merge their services.
      const byProvider = new Map<string, TodayProvider>();
      for (const item of list) {
        const id = item.provider?.id;
        if (!id) continue;
        const existing = byProvider.get(id);
        if (existing) {
          existing.assigned_services = Array.from(
            new Set([...(existing.assigned_services || []), ...(item.assigned_services || [])])
          );
        } else {
          // status stays the attendance mark. on_leave rides alongside it — see
          // the note on AttendanceStatus for why they must not be merged.
          byProvider.set(id, { ...item, status: normalizeStatus(item.status) });
        }
      }
      setItems(Array.from(byProvider.values()));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload whenever the host screen regains focus so a backend change (e.g. a
  // removed duplicate assignment) is reflected without restarting the app.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  // ...and in place when an approval lands (e.g. a substitute is assigned) or
  // the app comes back to the foreground.
  useForegroundRefresh(useCallback(() => load(true), [load]));

  const mark = async (item: TodayProvider, status: AttendanceStatus) => {
    const providerId = item.provider.id;
    setMarkingId(providerId);
    try {
      const photo = status === "present" ? await capturePhoto() : null;
      if (photo === "cancelled") return;
      const res = await markAttendance(providerId, status, photo);
      const updated = res?.data;
      if (updated?.status) {
        setItems((prev) =>
          prev.map((x) =>
            x.provider.id === providerId
              ? { ...x, status: updated.status, marked_at: updated.marked_at, photo_url: updated.photo_url }
              : x
          )
        );
      } else {
        load();
      }
    } catch {
      load();
    } finally {
      setMarkingId(null);
    }
  };

  // Absent isn't just a note: it asks the society for a substitute, so one
  // stray tap shouldn't do it.
  const confirmAbsent = (item: TodayProvider) => {
    const name = item.provider.first_name || t("helpers.yourHelp");
    appAlert(
      t("helpers.markAbsentTitle", { name }),
      t("helpers.markAbsentText"),
      [
        { text: t("helpers.cancel"), style: "cancel" },
        { text: t("helpers.markAbsent"), style: "destructive", onPress: () => mark(item, "absent") },
      ]
    );
  };

  // Loading: a skeleton in the shape of the card that's coming, so the layout
  // doesn't jump. A spinner tells you nothing about what's about to appear.
  if (loading) {
    return (
      <View style={s.card}>
        <View style={s.row}>
          <View style={[s.avatar, s.skeleton]} />
          <View style={s.info}>
            <View style={[s.skeleton, s.skelLine, { width: "55%" }]} />
            <View style={[s.skeleton, s.skelLine, { width: "35%", height: 10, marginTop: 8 }]} />
          </View>
        </View>
        <View style={[s.skeleton, { height: 44, borderRadius: 10, marginTop: 16 }]} />
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={[s.card, s.empty]}>
        <View style={s.emptyIcon}>
          <Ionicons name="cafe-outline" size={20} color={theme.textTertiary} />
        </View>
        <Text style={s.emptyTitle}>{t("helpers.nothingToday")}</Text>
        <Text style={s.emptyText}>{t("helpers.notDue")}</Text>
      </View>
    );
  }

  // Who is standing in for whom. A substitute row names the provider it covers,
  // and being covered is itself proof that person isn't coming — independent of
  // `on_leave`, which only flips for *approved* time-off and so can still read
  // false while a stand-in has already been assigned.
  const coveredBy = new Map<string, string>();
  for (const item of items) {
    const target = item.substitute_for;
    if (!target) continue;
    const name = `${item.provider.first_name} ${item.provider.last_name || ""}`.trim();
    coveredBy.set(target, name);
  }

  return (
    <View style={{ gap: 12 }}>
      {items.map((item, index) => {
        const { provider } = item;
        const img = mediaSource(provider.profile_image);
        const busy = markingId === provider.id;
        const cover = coveredBy.get(provider.id);
        // Not coming today, for either reason. Both suppress the attendance
        // controls — marking someone present who was never expected is wrong
        // regardless of *why* they were not expected.
        const onLeave = !!item.on_leave || !!cover;
        const fmtTime = item.marked_at
          ? new Date(item.marked_at).toLocaleTimeString(t.locale, { hour: "numeric", minute: "2-digit" })
          : null;
        return (
          <View key={item.assignment_id ?? `${provider.id}-${index}`} style={s.card}>
            {/* A maid who isn't coming is dimmed — present on the card so the
                resident knows who is off, but visibly not today's business. */}
            {/* Tapping the person opens who they are: photo, verification,
                rating — and lets the resident rate them. */}
            <TouchableOpacity
              style={[s.row, onLeave && s.dimmed]}
              activeOpacity={0.7}
              onPress={() =>
                setSheet({
                  providerId: provider.id,
                  assignmentId: item.assignment_id ?? null,
                  coveringFor: item.substitute_for_name ?? null,
                })
              }
              accessibilityRole="button"
              accessibilityLabel={t("helpers.viewProfile", { name: provider.first_name })}
            >
              {img ? (
                <Image source={img} style={s.avatar} />
              ) : (
                <View style={[s.avatar, s.avatarFallback]}>
                  <Ionicons name="person" size={20} color={theme.accent} />
                </View>
              )}
              <View style={s.info}>
                <Text style={s.name} numberOfLines={1}>
                  {provider.first_name} {provider.last_name || ""}
                </Text>
                <Text style={s.role} numberOfLines={1}>
                  {[
                    item.substitute_for_name
                      ? t("helpers.coveringFor", { name: item.substitute_for_name })
                      : item.assigned_services?.join(", ") || t("helpers.homeHelp"),
                    formatSchedule(item),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
                <View style={s.trust}>
                  {provider.is_verified ? (
                    <View style={s.trustItem}>
                      <Ionicons name="shield-checkmark" size={12} color={theme.success} />
                      <Text style={[s.trustText, { color: theme.success }]}>{t("helpers.verified")}</Text>
                    </View>
                  ) : null}
                  <View style={s.trustItem}>
                    <Ionicons name="star" size={11} color={theme.warning} />
                    <Text style={s.trustText}>
                      {provider.rating_count && provider.rating != null
                        ? `${provider.rating.toFixed(1)} (${provider.rating_count})`
                        : t("helpers.new")}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Leave outranks the attendance badge in the corner slot: "not
                  expected" is the more important fact. The underlying status is
                  untouched and still whatever the server said. */}
              {onLeave ? (
                <View style={[s.badge, { backgroundColor: theme.surfaceAlt }]}>
                  <Text style={[s.badgeText, { color: theme.textSecondary }]}>
                    {t(item.on_leave ? "helpers.onLeave" : "helpers.away")}
                  </Text>
                </View>
              ) : item.status ? (
                <View style={[s.badge, { backgroundColor: statusTint(item.status) }]}>
                  <Text style={[s.badgeText, { color: statusColor(item.status) }]}>
                    {statusLabel(item.status)}
                  </Text>
                </View>
              ) : (
                <Text style={s.scheduled}>{t("helpers.scheduled")}</Text>
              )}
            </TouchableOpacity>

            {/* Approved time-off, set by an admin. Terminal: no Mark Present, and
                no tap-to-change — a resident must not be able to record
                attendance for someone who was never expected. The backend would
                accept it. */}
            {onLeave ? (
              <View style={s.amendRow}>
                <Ionicons name="calendar-outline" size={15} color={theme.textTertiary} />
                <Text style={s.amendText}>
                  {cover ? t("helpers.notVisitingCovered", { name: cover }) : t("helpers.notVisiting")}
                </Text>
              </View>
            ) : item.status ? (
              <TouchableOpacity
                style={s.amendRow}
                onPress={() =>
                  setItems((prev) => prev.map((x, i) => (i === index ? { ...x, status: null } : x)))
                }
              >
                <Ionicons name="checkmark-circle" size={16} color={statusColor(item.status)} />
                <Text style={s.amendText}>
                  {item.status === "present" && fmtTime
                    ? t("helpers.arrivedAt", { time: fmtTime })
                    : item.status === "absent"
                      ? // Marking absent *is* the substitute request: it lands on the
                        // society's Substitute Requests list. Once a stand-in is
                        // assigned, the onLeave branch above names them instead.
                        t("helpers.substituteRequested")
                      : t("helpers.tapToChange")}
                </Text>
              </TouchableOpacity>
            ) : busy ? (
              <View style={s.amendRow}>
                <ActivityIndicator color={theme.accent} size="small" />
              </View>
            ) : (
              <View style={s.actions}>
                <TouchableOpacity
                  style={[s.actionBtn, { backgroundColor: theme.accent }]}
                  activeOpacity={0.88}
                  onPress={() => mark(item, "present")}
                >
                  <Text style={[s.actionText, { color: theme.onAccent }]}>{t("helpers.markPresent")}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.actionBtn, s.actionGhost]}
                  activeOpacity={0.7}
                  onPress={() => confirmAbsent(item)}
                >
                  <Text style={[s.actionText, { color: theme.textSecondary }]}>{t("helpers.absent")}</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Once they have turned up, ask how it went — especially for a
                substitute the resident has never met. Disappears once rated. */}
            {!onLeave && item.status === "present" && !item.my_rating ? (
              <TouchableOpacity
                style={s.ratePrompt}
                activeOpacity={0.75}
                onPress={() =>
                  setSheet({
                    providerId: provider.id,
                    assignmentId: item.assignment_id ?? null,
                    coveringFor: item.substitute_for_name ?? null,
                  })
                }
              >
                <Ionicons name="star-outline" size={15} color={theme.accent} />
                <Text style={[s.ratePromptText, { color: theme.accent }]}>
                  {t(item.substitute_for_name ? "helpers.rateCover" : "helpers.rate", { name: provider.first_name })}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        );
      })}

      <ProviderProfileSheet
        providerId={sheet?.providerId ?? null}
        assignmentId={sheet?.assignmentId}
        coveringFor={sheet?.coveringFor}
        onClose={() => setSheet(null)}
        onRated={(assignmentId, rating) =>
          setItems((prev) =>
            prev.map((x) => (x.assignment_id === assignmentId ? { ...x, my_rating: rating } : x))
          )
        }
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    // One border treatment in both themes: on dark the lifted surface alone was
    // too soft to separate the card from the page.
    card: {
      backgroundColor: t.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
      padding: 16,
    },

    /* EMPTY */
    empty: { alignItems: "center", paddingVertical: 28 },
    emptyIcon: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: t.surfaceAlt,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    emptyTitle: {
      fontFamily: fonts.displaySemibold,
      fontSize: 14,
      color: t.text,
      letterSpacing: -0.2,
    },
    emptyText: {
      fontFamily: fonts.displayMedium,
      fontSize: 12.5,
      color: t.textTertiary,
      marginTop: 4,
    },

    /* LOADING */
    skeleton: { backgroundColor: t.surfaceAlt, overflow: "hidden" },
    skelLine: { height: 12, borderRadius: 6 },

    /* CARD */
    row: { flexDirection: "row", alignItems: "center" },
    dimmed: { opacity: 0.55 },
    avatar: { width: 44, height: 44, borderRadius: 10 },
    avatarFallback: { backgroundColor: t.accentTint, alignItems: "center", justifyContent: "center" },
    info: { flex: 1, marginLeft: 12 },
    name: {
      fontFamily: fonts.displayBold,
      fontSize: 15,
      color: t.text,
      letterSpacing: -0.3,
    },
    role: {
      fontFamily: fonts.displayMedium,
      fontSize: 12.5,
      color: t.textTertiary,
      marginTop: 2,
    },
    scheduled: {
      fontFamily: fonts.displaySemibold,
      fontSize: 12,
      color: t.textTertiary,
    },
    badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    badgeText: { fontFamily: fonts.displayBold, fontSize: 11, letterSpacing: -0.1 },

    /* ACTIONS — primary is filled, secondary is a quiet ghost. The destructive
       reading of "Absent" comes from context, not from colouring it red. */
    actions: { flexDirection: "row", gap: 8, marginTop: 16 },
    actionBtn: {
      flex: 1,
      height: 44,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    actionGhost: {
      flex: 0,
      paddingHorizontal: 20,
      backgroundColor: "transparent",
      borderWidth: 1,
      borderColor: t.border,
    },
    actionText: { fontFamily: fonts.displayBold, fontSize: 13.5, letterSpacing: -0.2 },

    amendRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14 },
    amendText: { fontFamily: fonts.displayMedium, fontSize: 12.5, color: t.textTertiary },

    /* TRUST — verified + rating under the name */
    trust: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
    trustItem: { flexDirection: "row", alignItems: "center", gap: 3 },
    trustText: { fontFamily: fonts.displaySemibold, fontSize: 11.5, color: t.textSecondary },

    ratePrompt: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.border,
    },
    ratePromptText: { fontFamily: fonts.displaySemibold, fontSize: 12.5 },
  });
