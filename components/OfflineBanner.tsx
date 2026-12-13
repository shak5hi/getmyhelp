import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet } from "react-native";
import { Text } from "./ui/Text";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useNetworkStatus } from "../src/useNetworkStatus";
import { useT } from "../src/useT";

/**
 * A slim bar that appears while the device is offline and disappears when the
 * connection returns. Rendered once, near the app root.
 *
 * It only *reports* offline state — it doesn't block interaction, because cached
 * screens stay usable and any request that needs the network now fails as a
 * NetworkError (see api/client) rather than hanging. Fixed neutral colours so it
 * renders correctly even if it ends up above the theme provider.
 */
export default function OfflineBanner() {
  const online = useNetworkStatus();
  const insets = useSafeAreaInsets();
  const t = useT();

  if (online) return null;

  return (
    <Animated.View
      // No `exiting` animation: on Android (Fabric) a view kept alive to animate
      // out after removal can crash the next draw ("mViewFlags on a null
      // object" in dispatchGetDisplayList). Disappearing instantly is fine.
      entering={FadeInDown}
      style={[styles.bar, { paddingBottom: insets.bottom + 10 }]}
      accessibilityRole="alert"
      accessibilityLabel={t("common.offlineA11y")}
    >
      <Ionicons name="cloud-offline-outline" size={15} color="#FFFFFF" />
      <Text style={styles.text}>{t("common.offline")}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 10,
    backgroundColor: "#1B1525",
  },
  text: {
    fontFamily: "HankenGrotesk_600SemiBold",
    fontSize: 13,
    color: "#FFFFFF",
    letterSpacing: -0.1,
  },
});
