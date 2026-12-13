import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "./ui/Text";
import { fonts } from "../constants/tokens";
import { currentT } from "../src/translate";

/**
 * App-wide render-error catch.
 *
 * Without this, a single thrown exception during render unmounts the whole tree
 * and leaves a permanent blank screen — there is no browser to reload in a native
 * app. This turns that into a recoverable state: an apology and a "Try again"
 * that remounts the subtree.
 *
 * Class component on purpose: `getDerivedStateFromError` / `componentDidCatch`
 * have no hook equivalent.
 *
 * Theme note: this can render when providers themselves have failed, so it uses
 * fixed neutral colours rather than `useTheme()` — a boundary that depends on the
 * thing it's protecting against is no boundary at all.
 */
interface Props {
  children: React.ReactNode;
  /** Hook for a crash reporter (Sentry/Crashlytics) once one is wired in. */
  onError?: (error: Error, info: React.ErrorInfo) => void;
}

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Kept as console.error, not console.log: the release console-strip excludes
    // error/warn, so this survives to logcat and to a future crash reporter.
    console.error("[ErrorBoundary]", error, info.componentStack);
    this.props.onError?.(error, info);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;

    // Outside every provider (so it can catch them), hence the language as it is now.
    const t = currentT();
    return (
      <View style={styles.container}>
        <View style={styles.icon}>
          <Ionicons name="alert-circle-outline" size={30} color="#5A2CA0" />
        </View>
        <Text style={styles.title}>{t("common.errorTitle")}</Text>
        <Text style={styles.body}>
          {t("common.crashText")}
        </Text>
        <TouchableOpacity
          style={styles.button}
          onPress={this.reset}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={t("common.tryAgain")}
        >
          <Text style={styles.buttonText}>{t("common.tryAgain")}</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    backgroundColor: "#F7F4EE",
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: "#EEE8F7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    color: "#1B1525",
    letterSpacing: -0.4,
    marginBottom: 10,
    textAlign: "center",
  },
  body: {
    fontFamily: fonts.displayMedium,
    fontSize: 14,
    lineHeight: 21,
    color: "#4D4658",
    textAlign: "center",
    marginBottom: 28,
  },
  button: {
    height: 50,
    paddingHorizontal: 32,
    borderRadius: 12,
    backgroundColor: "#5A2CA0",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontFamily: fonts.displayBold,
    fontSize: 15,
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
});
