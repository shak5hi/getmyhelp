import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Text } from "./ui/Text";
import PrimaryButton from "./PrimaryButton";
import { useTheme } from "../src/ThemeContext";
import { Theme } from "../constants/themes";
import { fonts, radii, spacing, type as typeScale } from "../constants/tokens";
import { longDate } from "../src/billingCopy";
import { useT } from "../src/useT";

/**
 * What the resident sees after Checkout closes.
 *
 *   success     the server confirmed it (verify, or the webhook while confirming)
 *   confirming  Checkout said yes but the server hasn't confirmed yet: polling
 *   pending     confirming ran out of time; the webhook will still settle it
 *   failed      Checkout failed or was dismissed: nothing was charged
 */
export type PaymentResultState =
  | {
      phase: "success";
      amount: number;
      invoiceNumber: string;
      planName: string | null;
      endDate: string | null; // "2027-01-04"; formatted here, in the app's language
    }
  | { phase: "confirming" }
  | { phase: "pending" }
  | { phase: "failed"; cancelled: boolean; message?: string };

const SUCCESS_GREEN = "#16A34A";
const AUTO_DONE_MS = 4000;

// Timeline (ms): background 0–200, circle 200–500, check 500–900, text 900–1200.
const T_CIRCLE = 200;
const T_CHECK = 500;
const T_TEXT = 900;
const T_END = 1200;

const CHECK_PATH = "M15 27 L23 35 L38 19";
const CHECK_LENGTH = 34; // 11.3 + 22.7, rounded up

const AnimatedPath = Animated.createAnimatedComponent(Path);

export function PaymentResult({
  state,
  onDone,
  onViewInvoice,
  onRetry,
}: {
  state: PaymentResultState | null;
  onDone: () => void;
  onViewInvoice: () => void;
  onRetry: () => void;
}) {
  // While the success animation runs, Android back does nothing; after it,
  // back means Done. The other screens close on back.
  const animating = useRef(false);
  const onBack = () => {
    if (!state || animating.current) return;
    onDone();
  };

  return (
    <Modal
      visible={!!state}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onBack}
    >
      {state?.phase === "success" && (
        <SuccessView
          state={state}
          animating={animating}
          onDone={onDone}
          onViewInvoice={onViewInvoice}
        />
      )}
      {(state?.phase === "confirming" || state?.phase === "pending") && (
        <ConfirmingView pending={state.phase === "pending"} onDone={onDone} onViewInvoice={onViewInvoice} />
      )}
      {state?.phase === "failed" && <FailedView state={state} onDone={onDone} onRetry={onRetry} />}
    </Modal>
  );
}

function SuccessView({
  state,
  animating,
  onDone,
  onViewInvoice,
}: {
  state: Extract<PaymentResultState, { phase: "success" }>;
  animating: React.MutableRefObject<boolean>;
  onDone: () => void;
  onViewInvoice: () => void;
}) {
  const insets = useSafeAreaInsets();
  const tr = useT();
  const bg = useSharedValue(0);
  const circle = useSharedValue(0);
  const check = useSharedValue(CHECK_LENGTH);
  const text = useSharedValue(0);
  const [interactive, setInteractive] = useState(false);

  useEffect(() => {
    animating.current = true;
    bg.value = withTiming(1, { duration: T_CIRCLE });
    // Under-damped so it overshoots a touch and settles in ~300 ms.
    circle.value = withDelay(T_CIRCLE, withSpring(1, { damping: 11, stiffness: 260, mass: 0.7 }));
    check.value = withDelay(
      T_CHECK,
      withTiming(0, { duration: T_TEXT - T_CHECK, easing: Easing.out(Easing.cubic) })
    );
    text.value = withDelay(T_TEXT, withTiming(1, { duration: T_END - T_TEXT, easing: Easing.out(Easing.quad) }));

    const haptic = setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, T_TEXT);
    const ready = setTimeout(() => {
      animating.current = false;
      setInteractive(true);
    }, T_END);
    const autoDone = setTimeout(onDone, T_END + AUTO_DONE_MS);
    return () => {
      animating.current = false;
      clearTimeout(haptic);
      clearTimeout(ready);
      clearTimeout(autoDone);
    };
    // Runs once per success screen; onDone is stable for its lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bgStyle = useAnimatedStyle(() => ({ opacity: bg.value }));
  const circleStyle = useAnimatedStyle(() => ({ transform: [{ scale: circle.value }] }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: check.value }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: text.value,
    transform: [{ translateY: (1 - text.value) * 14 }],
  }));

  return (
    <Animated.View
      style={[s.fill, { backgroundColor: SUCCESS_GREEN, paddingTop: insets.top, paddingBottom: insets.bottom + 24 }, bgStyle]}
      accessibilityViewIsModal
    >
      <StatusBar style="light" />
      <View style={s.center}>
        <Animated.View style={[s.circle, circleStyle]}>
          <Svg width={64} height={64} viewBox="0 0 52 52">
            <AnimatedPath
              d={CHECK_PATH}
              stroke={SUCCESS_GREEN}
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={CHECK_LENGTH}
              animatedProps={checkProps}
            />
          </Svg>
        </Animated.View>

        <Animated.View style={[s.successText, textStyle]} accessibilityLiveRegion="polite">
          <Text style={s.successTitle} accessibilityRole="header">{tr("payment.successTitle")}</Text>
          <Text style={s.successAmount}>{tr("payment.amountPaid", { amount: formatAmount(state.amount) })}</Text>
          {!!state.planName && (
            <Text style={s.successPlan}>
              {state.endDate
                ? tr("payment.activeUntil", { plan: state.planName, date: longDate(state.endDate, tr) })
                : tr("payment.active", { plan: state.planName })}
            </Text>
          )}
          <Text style={s.successInvoice}>{state.invoiceNumber}</Text>
        </Animated.View>
      </View>

      <Animated.View style={[s.successActions, textStyle]} pointerEvents={interactive ? "auto" : "none"}>
        <Pressable
          onPress={onDone}
          accessibilityRole="button"
          style={({ pressed }) => [s.whiteBtn, pressed && { opacity: 0.85 }]}
        >
          <Text style={s.whiteBtnText}>{tr("payment.done")}</Text>
        </Pressable>
        <Pressable
          onPress={onViewInvoice}
          accessibilityRole="button"
          style={({ pressed }) => [s.outlineBtn, pressed && { opacity: 0.7 }]}
        >
          <Text style={s.outlineBtnText}>{tr("payment.viewInvoice")}</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

function ConfirmingView({
  pending,
  onDone,
  onViewInvoice,
}: {
  pending: boolean;
  onDone: () => void;
  onViewInvoice: () => void;
}) {
  const { theme } = useTheme();
  const t = useMemo(() => themed(theme), [theme]);
  const tr = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.fill, t.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
      <StatusBar style={theme.mode === "dark" ? "light" : "dark"} />
      <View style={s.center} accessibilityLiveRegion="polite">
        {pending ? (
          <View style={[s.iconCircle, { backgroundColor: theme.warningTint }]}>
            <Ionicons name="time-outline" size={40} color={theme.warning} />
          </View>
        ) : (
          <ActivityIndicator size="large" color={theme.accent} style={{ height: 88 }} />
        )}
        <Text style={t.title}>{tr(pending ? "payment.stillConfirming" : "payment.confirming")}</Text>
        <Text style={t.body}>
          {tr(pending ? "payment.stillConfirmingText" : "payment.confirmingText")}
        </Text>
      </View>
      {pending && (
        <View style={s.actions}>
          <PrimaryButton title={tr("payment.done")} onPress={onDone} />
          <PrimaryButton title={tr("payment.viewInvoice")} variant="ghost" onPress={onViewInvoice} />
        </View>
      )}
    </View>
  );
}

function FailedView({
  state,
  onDone,
  onRetry,
}: {
  state: Extract<PaymentResultState, { phase: "failed" }>;
  onDone: () => void;
  onRetry: () => void;
}) {
  const { theme } = useTheme();
  const t = useMemo(() => themed(theme), [theme]);
  const tr = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.fill, t.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
      <StatusBar style={theme.mode === "dark" ? "light" : "dark"} />
      <View style={s.center} accessibilityLiveRegion="polite">
        <View style={[s.iconCircle, { backgroundColor: theme.dangerTint }]}>
          <Ionicons name="close" size={40} color={theme.danger} />
        </View>
        <Text style={t.title}>{tr("payment.failedTitle")}</Text>
        <Text style={t.body}>{tr("payment.notCharged")}</Text>
        {!state.cancelled && !!state.message && <Text style={t.detail}>{state.message}</Text>}
      </View>
      <View style={s.actions}>
        <PrimaryButton title={tr("payment.tryAgain")} onPress={onRetry} />
        <PrimaryButton title={tr("payment.notNow")} variant="ghost" onPress={onDone} />
      </View>
    </View>
  );
}

const formatAmount = (n: number) =>
  n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

const s = StyleSheet.create({
  fill: { flex: 1, paddingHorizontal: spacing.xl },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  circle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  successText: { alignItems: "center", gap: 6 },
  successTitle: { fontFamily: fonts.bold, fontSize: 28, color: "#FFFFFF", letterSpacing: -0.4 },
  successAmount: { fontFamily: fonts.semibold, fontSize: 19, color: "#FFFFFF" },
  successPlan: { fontFamily: fonts.medium, fontSize: 15, color: "#FFFFFF", textAlign: "center", lineHeight: 21 },
  successInvoice: { fontFamily: fonts.medium, fontSize: 12.5, color: "rgba(255,255,255,0.7)", marginTop: 6 },
  successActions: { gap: 12 },
  whiteBtn: { height: 52, borderRadius: 10, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  whiteBtnText: { ...typeScale.button, color: SUCCESS_GREEN },
  outlineBtn: {
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  outlineBtnText: { ...typeScale.button, color: "#FFFFFF" },
  actions: { gap: 12 },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: radii.full,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
});

const themed = (t: Theme) =>
  StyleSheet.create({
    screen: { backgroundColor: t.bg },
    title: { fontFamily: fonts.bold, fontSize: 22, color: t.text, textAlign: "center", letterSpacing: -0.3 },
    body: { fontFamily: fonts.medium, fontSize: 15, color: t.textSecondary, textAlign: "center", lineHeight: 21, maxWidth: 320 },
    detail: { fontFamily: fonts.medium, fontSize: 13, color: t.textTertiary, textAlign: "center", marginTop: 4, maxWidth: 320 },
  });
