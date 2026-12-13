import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, FlatList, Pressable, ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, StyleSheet } from "react-native";
import { Text, TextInput } from "../../components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { fonts, radii, spacing } from "../../constants/tokens";
import { useTheme } from "../../src/ThemeContext";
import { useFeatureGuard } from "../../src/useFeatureGuard";
import { MODULES } from "../../src/featureRegistry";
import { Theme } from "../../constants/themes";
import { Facts, STARTERS, factsToText, gatherFacts, quickAnswer } from "../../src/ai/facts";
import { MODEL, downloadNow, prefetchModel, removeModel, sizeLabel, useModelStatus } from "../../src/ai/model";
import { loadModel, releaseModel, reply, stopReply, Turn } from "../../src/ai/llm";
import { appAlert } from "../../src/appAlert";
import { reportAiAnswer } from "../../src/sentry";
import { useT } from "../../src/useT";

/**
 * Ask AI: a small model (Qwen2.5 0.5B) running entirely on the phone.
 *
 * - Nothing is stored: the chat lives in this screen's state and is dropped,
 *   along with the model's memory, when the resident leaves the screen.
 * - Nothing is sent anywhere: the model sees only facts the app already shows
 *   (see src/ai/facts.ts), fetched from the usual endpoints.
 * - The model file is fetched in the background after login (src/ai/model.ts),
 *   so it's normally here already; this screen only shows that progress.
 *   Until it is (or if it can't load), the starter questions still work,
 *   answered straight from those facts.
 */

/** `ai`: written by the model (not a fixed answer), so it can be reported. */
type Message = { id: string; text: string; fromUser: boolean; ai?: boolean; question?: string; reported?: boolean };
/** The model in memory, as opposed to the file on disk (useModelStatus). */
type Engine = "idle" | "loading" | "ready" | "failed";

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export default function AskAiScreen() {
  // Edge-to-edge Android does not resize the window for the keyboard, and
  // KeyboardAvoidingView leaves a gap there once the keyboard closes, so lift
  // the composer by the keyboard's height ourselves. Android reports that
  // height above the navigation bar, which SafeAreaView already pads.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const shown = Keyboard.addListener("keyboardDidShow", (e) => setKeyboardHeight(e.endCoordinates.height));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setKeyboardHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  useFeatureGuard(MODULES.chatbot);
  const router = useRouter();
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  const t = useT();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [facts, setFacts] = useState<Facts | null>(null);
  const file = useModelStatus();
  const [engine, setEngine] = useState<Engine>("idle");
  const [isFocused, setIsFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = useRef<FlatList>(null);
  const focused = useRef(false);

  // Load into memory once the file is on disk and the resident is here — also
  // the moment a background download finishes while they wait on this screen.
  useEffect(() => {
    if (!isFocused || file.kind !== "ready" || engine !== "idle") return;
    setEngine("loading");
    loadModel()
      .then(() => focused.current && setEngine("ready"))
      .catch(() => focused.current && setEngine("failed"));
  }, [isFocused, file.kind, engine]);
  // A failed load discards the file and refetches it; get ready to load the
  // fresh copy when it lands.
  useEffect(() => {
    if (engine === "failed" && file.kind !== "ready") setEngine("idle");
  }, [engine, file.kind]);

  // Each visit starts fresh: new facts, empty chat; leaving frees everything.
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      setIsFocused(true);
      gatherFacts().then((f) => focused.current && setFacts(f)).catch(() => {});
      prefetchModel(); // no-op if ready or already downloading
      return () => {
        // The download (if any) carries on in the background; only the model's
        // memory and the chat are dropped.
        focused.current = false;
        setIsFocused(false);
        releaseModel();
        setEngine("idle");
        setMessages([]);
        setInput("");
        setBusy(false);
      };
    }, [])
  );

  // `starter` is the index of a suggested question; a typed question that is
  // word-for-word a suggestion gets the same exact answer.
  const ask = async (question: string, starter = STARTERS.findIndex((k) => t(k) === question.trim())) => {
    const q = question.trim();
    if (!q || busy) return;
    setInput("");
    const userMsg: Message = { id: newId(), text: q, fromUser: true };
    const botId = newId();
    const history = [...messages, userMsg];
    setMessages(history);

    // The starters always get the exact answer built from the facts, model or
    // not: a 0.5B model can misread "not due today" as "yes, coming", and these
    // are the questions residents ask most. Typed questions go to the model.
    const exact = facts && starter >= 0 ? quickAnswer(starter, facts, t) : null;
    if (exact || engine !== "ready") {
      setMessages((m) => [
        ...m,
        {
          id: botId,
          text:
            exact ??
            (file.kind === "unsupported"
              ? t("ai.typedUnsupported")
              : t("ai.typedWaiting")),
          fromUser: false,
        },
      ]);
      return;
    }

    setBusy(true);
    setMessages((m) => [...m, { id: botId, text: "", fromUser: false }]);
    try {
      const turns: Turn[] = history.map((x) => ({ role: x.fromUser ? "user" : "assistant", content: x.text }));
      const f = facts ?? (await gatherFacts().catch(() => null));
      const answer = await reply(f ? factsToText(f) : "No account details could be loaded.", turns, (partial) => {
        setMessages((m) => m.map((x) => (x.id === botId ? { ...x, text: partial } : x)));
      });
      setMessages((m) =>
        m.map((x) =>
          x.id === botId
            ? answer
              ? { ...x, text: answer, ai: true, question: q }
              : { ...x, text: t("ai.noAnswer") }
            : x
        )
      );
    } catch {
      setMessages((m) => m.map((x) => (x.id === botId ? { ...x, text: t("ai.somethingWrong") } : x)));
    } finally {
      setBusy(false);
    }
  };

  const openMenu = () => {
    appAlert(t("ai.title"), t("ai.menuText", { model: MODEL.name }), [
      { text: t("ai.clearChat"), onPress: () => setMessages([]) },
      {
        text: t("ai.removeModel"),
        style: "destructive",
        onPress: async () => {
          await releaseModel();
          setEngine("idle");
          await removeModel();
        },
      },
      { text: t("ai.close"), style: "cancel" },
    ]);
  };

  const canType = engine === "ready" && !busy;
  const pct = file.kind === "downloading" ? Math.round(file.progress * 100) : 0;

  // Play's AI-generated content policy: residents can flag a model answer from
  // inside the app. Only that question and answer are sent, after they confirm.
  const report = (item: Message) => {
    const send = (reason: string) => {
      reportAiAnswer(item.question ?? "", item.text, reason);
      setMessages((m) => m.map((x) => (x.id === item.id ? { ...x, reported: true } : x)));
      appAlert(t("ai.reportThanksTitle"), t("ai.reportThanksText"));
    };
    appAlert(
      t("ai.reportTitle"),
      t("ai.reportText"),
      [
        { text: t("ai.cancel"), style: "cancel" },
        { text: t("ai.reportWrong"), onPress: () => send("wrong") },
        { text: t("ai.reportOffensive"), style: "destructive", onPress: () => send("offensive") },
      ]
    );
  };

  const renderMessage = ({ item }: { item: Message }) => (
    <View style={item.fromUser ? s.userWrap : s.botWrap}>
      <View style={[s.bubble, item.fromUser ? s.user : s.bot]}>
        {item.text ? (
          <Text style={[s.text, { color: item.fromUser ? theme.onAccent : theme.text }]}>{item.text}</Text>
        ) : (
          <ActivityIndicator size="small" color={theme.accent} />
        )}
      </View>
      {item.ai && (
        <Pressable
          onPress={() => !item.reported && report(item)}
          disabled={item.reported}
          hitSlop={8}
          style={s.reportBtn}
          accessibilityRole="button"
          accessibilityLabel={t(item.reported ? "ai.reportedA11y" : "ai.reportA11y")}
        >
          <Ionicons name={item.reported ? "checkmark" : "flag-outline"} size={12} color={theme.textTertiary} />
          <Text style={s.reportText}>{t(item.reported ? "ai.reported" : "ai.report")}</Text>
        </Pressable>
      )}
    </View>
  );

  const intro = (
    <View style={s.intro}>
      <View style={s.introIcon}>
        <Ionicons name="sparkles" size={22} color={theme.accent} />
      </View>
      <Text style={s.introTitle}>{t("ai.introTitle")}</Text>
      <Text style={s.introBody}>
        {t("ai.introBody")}
      </Text>

      {file.kind === "downloading" && (
        <View style={s.card}>
          <Text style={s.cardTitle}>{t("ai.downloading", { pct })}</Text>
          <View style={s.track}>
            <View style={[s.fill, { width: `${pct}%` }]} />
          </View>
          <Text style={s.cardBody}>{t("ai.downloadingBody")}</Text>
        </View>
      )}
      {file.kind === "waiting" && (
        <View style={s.card}>
          <Text style={s.cardTitle}>
            {t(file.reason === "wifi" ? "ai.waitWifi" : file.reason === "storage" ? "ai.waitStorage" : "ai.removed")}
          </Text>
          <Text style={s.cardBody}>
            {file.reason === "wifi"
              ? t("ai.waitWifiBody", { size: sizeLabel })
              : file.reason === "storage"
                ? t("ai.waitStorageBody", { size: sizeLabel })
                : t("ai.removedBody")}
          </Text>
          {file.reason !== "storage" && (
            <Pressable style={s.primaryBtn} onPress={downloadNow}>
              <Text style={s.primaryBtnText}>{t(file.reason === "wifi" ? "ai.downloadNow" : "ai.downloadAgain")}</Text>
            </Pressable>
          )}
        </View>
      )}
      {file.kind === "unsupported" && (
        <View style={s.card}>
          <Text style={s.cardTitle}>
            {t(file.retry ? "ai.cantStart" : "ai.needsNewer")}
          </Text>
          <Text style={s.cardBody}>
            {t(file.retry ? "ai.cantStartBody" : "ai.needsNewerBody")}
          </Text>
          {file.retry && (
            <Pressable style={s.primaryBtn} onPress={downloadNow}>
              <Text style={s.primaryBtnText}>{t("ai.tryAgain")}</Text>
            </Pressable>
          )}
        </View>
      )}
      {file.kind === "failed" && (
        <View style={s.card}>
          <Text style={s.cardTitle}>{t("ai.downloadStopped")}</Text>
          <Text style={s.cardBody}>{t("ai.downloadStoppedBody")}</Text>
          <Pressable style={s.primaryBtn} onPress={downloadNow}>
            <Text style={s.primaryBtnText}>{t("ai.retry")}</Text>
          </Pressable>
        </View>
      )}
      {(file.kind === "unknown" || (file.kind === "ready" && (engine === "idle" || engine === "loading"))) && (
        <View style={[s.card, s.row]}>
          <ActivityIndicator size="small" color={theme.accent} />
          <Text style={s.cardBody}>{t("ai.starting")}</Text>
        </View>
      )}
      {file.kind === "ready" && engine === "failed" && (
        <View style={s.card}>
          <Text style={s.cardTitle}>{t("ai.cantStart")}</Text>
          <Text style={s.cardBody}>{t("ai.suggestionsStillWork")}</Text>
        </View>
      )}

      <View style={s.starters}>
        {STARTERS.map((key, i) => (
          <Pressable key={key} style={s.starter} onPress={() => ask(t(key), i)} disabled={busy}>
            <Text style={s.starterText}>{t(key)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={s.screen} edges={["top", "bottom"]}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} style={s.iconBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("ai.back")}>
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.title} numberOfLines={1}>{t("ai.title")}</Text>
          <View style={s.badgeRow}>
            <Ionicons name="lock-closed" size={11} color={theme.success} />
            <Text style={s.subtitle} numberOfLines={1}>{t("ai.badge")}</Text>
          </View>
        </View>
        <Pressable onPress={openMenu} style={s.iconBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("ai.menu")}>
          <Ionicons name="ellipsis-horizontal" size={20} color={theme.text} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[{ flex: 1 }, Platform.OS === "android" && { paddingBottom: keyboardHeight }]}
      >
        <FlatList
          ref={list}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(m) => m.id}
          ListHeaderComponent={intro}
          contentContainerStyle={s.list}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => messages.length && list.current?.scrollToEnd({ animated: true })}
        />

        <View style={s.composer}>
          <TextInput
            style={s.input}
            value={input}
            onChangeText={setInput}
            placeholder={t(engine === "ready" ? "ai.placeholderReady" : file.kind === "unsupported" ? "ai.placeholderUnsupported" : "ai.placeholderWaiting")}
            placeholderTextColor={theme.textTertiary}
            editable={canType}
            multiline
            maxLength={300}
            onSubmitEditing={() => ask(input)}
          />
          {busy ? (
            <Pressable style={s.send} onPress={stopReply} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("ai.stop")}>
              <Ionicons name="stop" size={18} color={theme.onAccent} />
            </Pressable>
          ) : (
            <Pressable style={[s.send, !(canType && input.trim()) && { opacity: 0.4 }]} onPress={() => ask(input)} disabled={!(canType && input.trim())} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("ai.send")}>
              <Ionicons name="arrow-up" size={18} color={theme.onAccent} />
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      paddingHorizontal: 12,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    iconBtn: { width: 36, height: 36, borderRadius: radii.md, alignItems: "center", justifyContent: "center" },
    title: { fontFamily: fonts.displayExtrabold, fontSize: 17, color: t.text, letterSpacing: -0.3 },
    badgeRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 },
    subtitle: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textSecondary },
    list: { padding: 20, paddingBottom: 24, gap: 10 },

    intro: { alignItems: "center", marginBottom: 12 },
    introIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: t.accentTint,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    introTitle: { fontFamily: fonts.displayBold, fontSize: 18, color: t.text, textAlign: "center" },
    introBody: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: t.textSecondary, textAlign: "center", marginTop: 6, maxWidth: 300 },

    card: {
      alignSelf: "stretch",
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: radii.lg,
      padding: 16,
      marginTop: 18,
      gap: 8,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    cardTitle: { fontFamily: fonts.displaySemibold, fontSize: 15, color: t.text },
    cardBody: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19, color: t.textSecondary },
    primaryBtn: { alignSelf: "flex-start", backgroundColor: t.accent, borderRadius: radii.md, paddingVertical: 10, paddingHorizontal: 18, marginTop: 4 },
    primaryBtnText: { fontFamily: fonts.displaySemibold, fontSize: 14, color: t.onAccent },
    track: { height: 6, borderRadius: 3, backgroundColor: t.surfaceAlt, overflow: "hidden" },
    fill: { height: 6, backgroundColor: t.accent },
    link: { fontFamily: fonts.medium, fontSize: 13.5, color: t.accent },

    starters: { alignSelf: "stretch", gap: 8, marginTop: 18 },
    starter: { borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, borderRadius: radii.lg, paddingVertical: 11, paddingHorizontal: 14 },
    starterText: { fontFamily: fonts.medium, fontSize: 14, color: t.text },

    botWrap: { alignSelf: "flex-start", maxWidth: "82%" },
    userWrap: { alignSelf: "flex-end", maxWidth: "82%" },
    reportBtn: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, marginLeft: 4, alignSelf: "flex-start" },
    reportText: { fontFamily: fonts.medium, fontSize: 11.5, color: t.textTertiary },
    bubble: { maxWidth: "100%", paddingVertical: 10, paddingHorizontal: 13, borderRadius: radii.lg },
    bot: { alignSelf: "flex-start", backgroundColor: t.surfaceAlt, borderBottomLeftRadius: 4 },
    user: { alignSelf: "flex-end", backgroundColor: t.accent, borderBottomRightRadius: 4 },
    text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },

    composer: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: t.border,
      backgroundColor: t.bg,
    },
    input: {
      flex: 1,
      maxHeight: 110,
      minHeight: 42,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 21,
      paddingHorizontal: 16,
      paddingTop: 11,
      paddingBottom: 11,
      fontFamily: fonts.regular,
      fontSize: 15,
      color: t.text,
    },
    send: { width: 42, height: 42, borderRadius: 21, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" },
  });
