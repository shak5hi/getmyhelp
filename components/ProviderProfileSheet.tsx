import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  ScrollView,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./ui/Text";
import BottomSheet from "./ui/BottomSheet";
import { getProviderProfile, rateAssignment, ProviderTrustProfile } from "../src/api/providerApi";
import { errorMessage } from "../src/api/client";
import { mediaSource } from "../src/media";
import { fonts } from "../constants/tokens";
import { useTheme } from "../src/ThemeContext";
import { Theme } from "../constants/themes";
import { useT } from "../src/useT";
import type { TKey } from "../src/translate";

// Shown on the sheet so residents know what "Verified" stands for. The English
// names are what the server lists in verified_checks; the keys are for display.
const CHECKS_EVERYONE: [string, TKey][] = [
  ["Profile photo", "helpers.checkPhoto"],
  ["Photo ID", "helpers.checkId"],
  ["Police verification", "helpers.checkPolice"],
];
const CHECK_DRIVER: [string, TKey] = ["Driving licence", "helpers.checkLicence"];

const STAR_LABELS: (TKey | null)[] = [
  null,
  "helpers.starPoor",
  "helpers.starBelow",
  "helpers.starOkay",
  "helpers.starGood",
  "helpers.starExcellent",
];

/**
 * Who is this person? Photo, name, verification and rating for a provider
 * who works for the resident — their regular help or a substitute — plus a
 * 1–5 star rating of their own.
 *
 * `assignmentId` is the assignment a new rating applies to (from Today's
 * Help). Without it the sheet falls back to the latest assignment the server
 * reports.
 */
export default function ProviderProfileSheet({
  providerId,
  assignmentId,
  coveringFor,
  onClose,
  onRated,
}: {
  providerId: string | null;
  assignmentId?: string | null;
  coveringFor?: string | null;
  onClose: () => void;
  onRated?: (assignmentId: string, rating: number) => void;
}) {
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  const t = useT();

  const [profile, setProfile] = useState<ProviderTrustProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stars, setStars] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!providerId) return;
    let alive = true;
    setProfile(null);
    setLoadError(null);
    setSaved(false);
    setSaveError(null);
    setLoading(true);
    getProviderProfile(providerId)
      .then((p) => {
        if (!alive) return;
        setProfile(p);
        setStars(p?.my_rating ?? 0);
        setFeedback(p?.my_feedback ?? "");
      })
      .catch((e) => alive && setLoadError(errorMessage(e, t("helpers.profileLoadError"))))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [providerId, t]);

  const submit = async () => {
    const target = assignmentId || profile?.rate_assignment_id;
    if (!target || !stars) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await rateAssignment(target, stars, feedback);
      if (updated) setProfile(updated);
      setSaved(true);
      onRated?.(target, stars);
    } catch (e) {
      setSaveError(errorMessage(e, t("helpers.ratingSaveError")));
    } finally {
      setSaving(false);
    }
  };

  const name = profile ? `${profile.first_name} ${profile.last_name || ""}`.trim() : "";
  const img = mediaSource(profile?.profile_image);
  const required = profile?.is_driver ? [...CHECKS_EVERYONE, CHECK_DRIVER] : CHECKS_EVERYONE;
  const meta = [
    profile?.roles?.length ? profile.roles.join(", ") : null,
    profile?.years_experience ? t("helpers.yearsExperience", { count: profile.years_experience }) : null,
  ].filter(Boolean).join(" · ");

  return (
    <BottomSheet visible={!!providerId} onClose={onClose}>
      {loading ? (
        <View style={s.center}>
          <ActivityIndicator color={theme.accent} />
        </View>
      ) : loadError ? (
        <View style={s.center}>
          <Text style={s.muted}>{loadError}</Text>
        </View>
      ) : profile ? (
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Identity */}
          <View style={s.head}>
            {img ? (
              <Image source={img} style={s.photo} />
            ) : (
              <View style={[s.photo, s.photoFallback]}>
                <Ionicons name="person" size={30} color={theme.accent} />
              </View>
            )}
            <Text style={s.name}>{name}</Text>
            {coveringFor ? <Text style={s.muted}>{t("helpers.coveringFor", { name: coveringFor })}</Text> : null}
            {meta ? <Text style={s.muted}>{meta}</Text> : null}

            <View style={s.pills}>
              <View
                style={[
                  s.pill,
                  { backgroundColor: profile.is_verified ? theme.successTint : theme.surfaceAlt },
                ]}
              >
                <Ionicons
                  name={profile.is_verified ? "shield-checkmark" : "shield-outline"}
                  size={13}
                  color={profile.is_verified ? theme.success : theme.textTertiary}
                />
                <Text
                  style={[s.pillText, { color: profile.is_verified ? theme.success : theme.textSecondary }]}
                >
                  {t(profile.is_verified ? "helpers.verified" : "helpers.verificationPending")}
                </Text>
              </View>
              <View style={[s.pill, { backgroundColor: theme.warningTint }]}>
                <Ionicons name="star" size={12} color={theme.warning} />
                <Text style={[s.pillText, { color: theme.warning }]}>
                  {profile.rating_count > 0 && profile.rating != null
                    ? t(profile.rating_count === 1 ? "helpers.ratingOne" : "helpers.ratingMany", {
                        rating: profile.rating.toFixed(1),
                        count: profile.rating_count,
                      })
                    : t("helpers.noRatings")}
                </Text>
              </View>
            </View>
          </View>

          {/* Background checks — which are done, never the documents themselves */}
          <Text style={s.section}>{t("helpers.backgroundChecks")}</Text>
          <View style={s.checks}>
            {required.map(([check, label]) => {
              const done = profile.verified_checks.includes(check);
              return (
                <View key={check} style={s.checkRow}>
                  <Ionicons
                    name={done ? "checkmark-circle" : "ellipse-outline"}
                    size={18}
                    color={done ? theme.success : theme.textTertiary}
                  />
                  <Text style={[s.checkText, !done && { color: theme.textTertiary }]}>{t(label)}</Text>
                  <Text style={[s.checkState, { color: done ? theme.success : theme.textTertiary }]}>
                    {t(done ? "helpers.checked" : "helpers.pending")}
                  </Text>
                </View>
              );
            })}
          </View>
          {profile.languages_known?.length ? (
            <Text style={[s.muted, { marginTop: 10 }]}>{t("helpers.speaks", { languages: profile.languages_known.join(", ") })}</Text>
          ) : null}

          {/* My rating */}
          <Text style={s.section}>
            {profile.my_rating ? t("helpers.yourRating") : t("helpers.howWas", { name: profile.first_name })}
          </Text>
          <View style={s.stars} accessibilityRole="adjustable" accessibilityLabel={t("helpers.ratingA11y", { stars })}>
            {[1, 2, 3, 4, 5].map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => {
                  setStars(n);
                  setSaved(false);
                }}
                hitSlop={6}
                accessibilityLabel={n === 1 ? t("helpers.starOneA11y") : t("helpers.starsA11y", { count: n })}
              >
                <Ionicons
                  name={n <= stars ? "star" : "star-outline"}
                  size={34}
                  color={n <= stars ? theme.warning : theme.textTertiary}
                />
              </TouchableOpacity>
            ))}
          </View>
          <Text style={[s.muted, { textAlign: "center", minHeight: 18 }]}>{STAR_LABELS[stars] ? t(STAR_LABELS[stars]!) : ""}</Text>

          <TextInput
            style={s.input}
            value={feedback}
            onChangeText={(text) => {
              setFeedback(text);
              setSaved(false);
            }}
            placeholder={t("helpers.feedbackPlaceholder")}
            placeholderTextColor={theme.textTertiary}
            multiline
            maxLength={500}
          />

          {saveError ? <Text style={[s.muted, { color: theme.danger }]}>{saveError}</Text> : null}

          <TouchableOpacity
            style={[s.submit, { backgroundColor: theme.accent }, (!stars || saving) && { opacity: 0.5 }]}
            disabled={!stars || saving}
            onPress={submit}
            activeOpacity={0.88}
          >
            {saving ? (
              <ActivityIndicator color={theme.onAccent} />
            ) : (
              <Text style={[s.submitText, { color: theme.onAccent }]}>
                {t(saved ? "helpers.ratingSaved" : profile.my_rating ? "helpers.updateRating" : "helpers.submitRating")}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      ) : null}
    </BottomSheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    center: { paddingVertical: 40, alignItems: "center" },
    head: { alignItems: "center", gap: 4 },
    photo: { width: 84, height: 84, borderRadius: 20, marginBottom: 8 },
    photoFallback: { backgroundColor: t.accentTint, alignItems: "center", justifyContent: "center" },
    name: { fontFamily: fonts.displayBold, fontSize: 19, color: t.text, letterSpacing: -0.4 },
    muted: { fontFamily: fonts.displayMedium, fontSize: 13, color: t.textTertiary },
    pills: { flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap", justifyContent: "center" },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    pillText: { fontFamily: fonts.displayBold, fontSize: 12 },
    section: {
      fontFamily: fonts.displaySemibold,
      fontSize: 14,
      color: t.text,
      marginTop: 22,
      marginBottom: 10,
    },
    checks: { borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 12 },
    checkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 11,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.border,
    },
    checkText: { flex: 1, fontFamily: fonts.displayMedium, fontSize: 14, color: t.text },
    checkState: { fontFamily: fonts.displaySemibold, fontSize: 12 },
    stars: { flexDirection: "row", justifyContent: "center", gap: 10, marginTop: 2 },
    input: {
      marginTop: 12,
      minHeight: 64,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 10,
      padding: 12,
      fontFamily: fonts.displayMedium,
      fontSize: 14,
      color: t.text,
      textAlignVertical: "top",
    },
    submit: {
      height: 48,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 14,
      marginBottom: 6,
    },
    submitText: { fontFamily: fonts.displayBold, fontSize: 14.5 },
  });
