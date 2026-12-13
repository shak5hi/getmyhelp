import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import TabBar from "../../components/ui/TabBar";
import SideNav, { SIDE_NAV_WIDTH } from "../../components/ui/SideNav";
import { useResponsive } from "../../src/useResponsive";
import { useFeature } from "../../src/FeatureContext";
import { useRoleGuard } from "../../src/useRoleGuard";
import { useT } from "../../src/useT";
import { HELD_BACK_TABS, MODULES } from "../../src/featureRegistry";

// Outline when idle, filled when selected — weight, not just colour, carries
// the selected state, which keeps it legible for colour-blind users.
const icon = (
  name: keyof typeof Ionicons.glyphMap,
  filled: keyof typeof Ionicons.glyphMap
) => {
  const TabIcon = ({ color, focused }: { color: string; focused: boolean }) => (
    <Ionicons name={focused ? filled : name} size={21} color={color} />
  );
  TabIcon.displayName = `TabIcon(${name})`;
  return TabIcon;
};

// A disabled module's tab is removed from the bar and its route blocked by
// setting `href: null` (the same mechanism already used for chatbot/subscriptions).
const tabHref = (enabled: boolean) => (enabled ? undefined : null);



export default function TabLayout() {
  useRoleGuard("customer", "/(guard-tabs)/visitor-list");
  const community = useFeature(MODULES.community);
  const visitors = useFeature(MODULES.visitors);
  const t = useT();
  const { breakpoint, isWide } = useResponsive();

  // Presentation lives in components/ui/TabBar (mobile) and SideNav (tablet/
  // desktop). Routing, feature gating and the `href: null` contract are
  // untouched — both bars read the same descriptors the default one did.
  const renderTabBar = (props: BottomTabBarProps) =>
    isWide ? <SideNav {...props} /> : <TabBar {...props} />;

  return (
    <Tabs
      tabBar={renderTabBar}
      screenOptions={{
        headerShown: false,
        sceneStyle: isWide
          ? { marginLeft: breakpoint === "desktop" ? SIDE_NAV_WIDTH.desktop : SIDE_NAV_WIDTH.tablet }
          : undefined,
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: t("common.tabHome"), tabBarIcon: icon("home-outline", "home") }} />
      <Tabs.Screen name="society" options={{ title: t("common.tabSociety"), tabBarIcon: icon("business-outline", "business"), href: tabHref(!HELD_BACK_TABS.includes("society")) }} />
      <Tabs.Screen name="community" options={{ title: t("common.tabCommunity"), tabBarIcon: icon("people-outline", "people"), href: tabHref(community) }} />
      <Tabs.Screen name="visitors" options={{ title: t("common.tabVisitors"), tabBarIcon: icon("walk-outline", "walk"), href: tabHref(visitors) }} />
      <Tabs.Screen name="profile" options={{ title: t("common.tabAccount"), tabBarIcon: icon("person-outline", "person") }} />
      <Tabs.Screen name="chatbot" options={{ href: null }} />
      <Tabs.Screen name="subscriptions" options={{ href: null }} />
    </Tabs>
  );
}
