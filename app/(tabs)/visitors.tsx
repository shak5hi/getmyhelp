import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ScreenHeader } from "../../components/ui/ScreenHeader";
import PrimaryButton from "../../components/PrimaryButton";
import { SafeAreaView } from "react-native-safe-area-context";
import VisitorHistoryScreen from "../visitor/visitor-history";
import ActiveInvitesScreen from "../visitor/active-invites";
import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";
import SegmentedControl from "../../components/ui/SegmentedControl";
import { useFeatureGuard } from "../../src/useFeatureGuard";
import { MODULES } from "../../src/featureRegistry";

const TABS = ["Active", "History"] as const;

export default function VisitorsScreen() {
  useFeatureGuard(MODULES.visitors);
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>("Active");

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title="Visitors" subtitle="Invite guests and see who came by" />

      {/* One clear primary action: invite a guest. QR vs OTP is chosen inside. */}
      <PrimaryButton
        title="Invite a guest"
        icon="add"
        onPress={() => router.push("/visitor/invite")}
        style={styles.inviteBtn}
      />

      <View style={styles.segmentWrap}>
        <SegmentedControl
          segments={TABS as unknown as string[]}
          value={TABS.indexOf(activeTab)}
          onChange={(i) => setActiveTab(TABS[i])}
        />
      </View>

      <View style={{ flex: 1 }}>
        {activeTab === "Active" && <ActiveInvitesScreen />}
        {activeTab === "History" && <VisitorHistoryScreen />}
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  inviteBtn: { marginHorizontal: 20, marginTop: 4 },
  segmentWrap: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: t.bg,
  },
});
