import { fonts } from "../../constants/tokens";
import { useRouter } from "expo-router";
import { useEffect, useState , useMemo } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "../../components/ui/Text";
import ConfirmDialog, { DialogActions, DialogMessage, DialogTitle } from "../../components/ui/ConfirmDialog";
import PrimaryButton from "../../components/PrimaryButton";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";
import { clearSession, apiGet, apiDelete, errorMessage } from "../../src/api/client";
import { unregisterForPush } from "../../src/push";
import { appAlert } from "../../src/appAlert";

export default function GuardProfileScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [profile, setProfile] = useState<any>(null);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        // apiGet injects auth header, timeout, and 401 guard automatically.
        const json = await apiGet("/customer/profile");
        setProfile(json?.data ?? json);
      } catch {}
    })();
  }, []);

  const handleLogout = async () => {
    appAlert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          // Stop pushes to this device before the session token is wiped.
          await unregisterForPush();
          await clearSession();
          router.replace("/");
        },
      },
    ]);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      appAlert("Invalid input", "Please type DELETE to confirm.");
      return;
    }
    setDeleting(true);
    try {
      await apiDelete("/customer/account");
      await unregisterForPush();
      await clearSession();
      router.replace("/");
    } catch (error) {
      console.error("Error deleting account:", error);
      appAlert("Couldn't delete your account", errorMessage(error, "Please try again."));
    } finally {
      setDeleting(false);
      setDeleteModalVisible(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Guard Profile</Text>
      {profile && (
        <View style={styles.card}>
          <Text style={styles.name}>{profile.first_name} {profile.last_name}</Text>
          <Text style={styles.info}>{profile.phone ?? profile.email}</Text>
          <Text style={styles.roleTag}>Guard</Text>
        </View>
      )}
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={[styles.logoutBtn, { marginTop: 12, backgroundColor: "transparent", borderWidth: 1, borderColor: theme.danger }]} 
        onPress={() => {
          setDeleteConfirmText("");
          setDeleteModalVisible(true);
        }}
      >
        <Text style={[styles.logoutText, { color: theme.danger }]}>Delete my account</Text>
      </TouchableOpacity>

      <View style={styles.legalRow}>
        <Text style={styles.legalLink} onPress={() => router.push("/legal?doc=terms")} accessibilityRole="link">
          Terms and Conditions
        </Text>
        <Text style={styles.legalDot}>·</Text>
        <Text style={styles.legalLink} onPress={() => router.push("/legal?doc=privacy")} accessibilityRole="link">
          Privacy Policy
        </Text>
      </View>

      {/* DELETE ACCOUNT DIALOG */}
      <ConfirmDialog visible={deleteModalVisible} onClose={() => setDeleteModalVisible(false)}>
        <DialogTitle>Delete account</DialogTitle>
        <DialogMessage>
          This can{"'"}t be undone. Your name, number and flat details are deleted. Community posts, tickets, invoices and visitor logs are kept without your name.
          Type &quot;DELETE&quot; to confirm.
        </DialogMessage>
        <TextInput
          style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: theme.text, backgroundColor: theme.bg, marginBottom: 16 }}
          placeholder="DELETE"
          placeholderTextColor={theme.textTertiary}
          onChangeText={setDeleteConfirmText}
          value={deleteConfirmText}
          autoCapitalize="characters"
        />
        <DialogActions>
          <PrimaryButton title="Cancel" variant="ghost" size="md" onPress={() => setDeleteModalVisible(false)} />
          <PrimaryButton title="Delete" variant="danger" size="md" onPress={handleDeleteAccount} loading={deleting} />
        </DialogActions>
      </ConfirmDialog>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg, padding: 20 },
  title: { fontSize: 22, fontFamily: fonts.displayBold, color: t.text, marginBottom: 24 },
  card: {
    backgroundColor: t.card,
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    marginBottom: 32,
  },
  name: { fontSize: 18, fontFamily: fonts.displayBold, color: t.text, marginBottom: 4 },
  info: { fontSize: 14, color: t.textSecondary, marginBottom: 8 },
  roleTag: {
    backgroundColor: t.accentTint,
    color: t.accent,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    fontSize: 13,
    fontFamily: fonts.displaySemibold,
  },
  logoutBtn: {
    backgroundColor: t.danger,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  logoutText: { color: "#fff", fontFamily: fonts.displayBold, fontSize: 16 },
  legalRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 24 },
  legalLink: { fontFamily: fonts.semibold, fontSize: 13.5, color: t.textSecondary, textDecorationLine: "underline" },
  legalDot: { color: t.textTertiary },
});
