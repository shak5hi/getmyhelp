import { Ionicons } from "@expo/vector-icons";
import { fonts } from "../../constants/tokens";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState , useMemo } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "../../components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";
import {
  approveVisitor,
  getResidentVisitorDetail,
  rejectVisitor,
} from "../../src/api/visitorApi";
import config from "../../src/config";
import { StatusPill, visitorStatusTone } from "../../components/ui/StatusPill";
import { appAlert } from "../../src/appAlert";

const toFullUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${config.fileBaseUrl}${url}`;
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Waiting for your approval",
  approved: "You approved this visitor",
  rejected: "You rejected this visitor",
  checked_in: "Visitor is inside",
  checked_out: "Visitor has left",
  expired: "Approval expired",
};

export default function ResidentVisitorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [visitor, setVisitor] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [rejectNote, setRejectNote] = useState("");

  useEffect(() => {
    if (id) {
      getResidentVisitorDetail(id)
        .then((res) => setVisitor(res?.data ?? res))
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [id]);

  const handleApprove = async () => {
    setActing(true);
    try {
      await approveVisitor(id!);
      setVisitor((v: any) => ({ ...v, status: "approved" }));
    } catch {
      appAlert("Error", "Failed to approve visitor");
    } finally {
      setActing(false);
    }
  };

  const handleReject = async () => {
    if (!rejectNote.trim()) {
      appAlert("Required", "Please provide a reason");
      return;
    }
    setActing(true);
    try {
      await rejectVisitor(id!, rejectNote);
      setVisitor((v: any) => ({ ...v, status: "rejected" }));
      setShowReject(false);
    } catch {
      appAlert("Error", "Failed to reject visitor");
    } finally {
      setActing(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={theme.accent} />
      </SafeAreaView>
    );
  }

  if (!visitor) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={{ color: theme.textSecondary }}>Visitor not found</Text>
      </SafeAreaView>
    );
  }

  const isPending = visitor.status === "pending";

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {visitor.selfie_url ? (
          <Image source={{ uri: toFullUrl(visitor.selfie_url)! }} style={styles.selfie} />
        ) : (
          <View style={[styles.selfie, styles.selfiePlaceholder]}>
            <Ionicons name="person-outline" size={48} color={theme.textTertiary} />
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.name}>{visitor.name}</Text>
          <Text style={styles.info}>{visitor.mobile}</Text>
          <Text style={styles.info}>Purpose: {visitor.purpose}</Text>
          {visitor.flat_number && (
            <Text style={styles.info}>Flat: {visitor.flat_number}</Text>
          )}
          {visitor.created_at && (
            <Text style={styles.date}>
              {new Date(visitor.created_at).toLocaleString()}
            </Text>
          )}
        </View>

        <View style={styles.statusBox}>
          <StatusPill
            tone={visitorStatusTone(visitor.status)}
            label={STATUS_LABEL[visitor.status] ?? visitor.status}
          />
        </View>

        {isPending && !showReject && (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.btn, styles.rejectBtn]}
              onPress={() => setShowReject(true)}
              disabled={acting}
            >
              <Text style={styles.btnText}>Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.approveBtn]}
              onPress={handleApprove}
              disabled={acting}
            >
              {acting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.btnText}>Approve</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {isPending && showReject && (
          <View style={{ width: "100%" }}>
            <TextInput
              style={styles.rejectInput}
              placeholder="Reason for rejection..."
              value={rejectNote}
              onChangeText={setRejectNote}
              multiline
            />
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.btn, styles.cancelBtn]}
                onPress={() => { setShowReject(false); setRejectNote(""); }}
                disabled={acting}
              >
                <Text style={styles.cancelBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.rejectBtn]}
                onPress={handleReject}
                disabled={acting}
              >
                {acting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.btnText}>Confirm Reject</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: 20, alignItems: "center" },
  selfie: { width: 120, height: 120, borderRadius: 60, marginBottom: 20 },
  selfiePlaceholder: {
    backgroundColor: t.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    width: "100%",
    backgroundColor: t.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    alignItems: "center",
  },
  name: { fontSize: 20, fontFamily: fonts.displayBold, color: t.text, marginBottom: 4 },
  info: { fontSize: 15, color: t.textSecondary, marginBottom: 2 },
  date: { fontSize: 12, color: t.textTertiary, marginTop: 6 },
  statusBox: {
    width: "100%",
    alignItems: "center",
    marginBottom: 24,
  },
  actionRow: { flexDirection: "row", gap: 12, width: "100%" },
  btn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: "center" },
  approveBtn: { backgroundColor: t.success },
  rejectBtn: { backgroundColor: t.danger },
  cancelBtn: { backgroundColor: t.surfaceAlt },
  btnText: { color: "#fff", fontSize: 15, fontFamily: fonts.displayBold },
  cancelBtnText: { color: t.text, fontSize: 15, fontFamily: fonts.displaySemibold },
  rejectInput: {
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 80,
    marginBottom: 12,
    textAlignVertical: "top",
    backgroundColor: t.card,
    width: "100%",
  },
});
