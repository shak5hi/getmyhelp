import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useRef, useState } from "react";
import { ScrollView } from "react-native";
import { Text } from "../ui/Text";
import ConfirmDialog, { DialogActions, DialogTitle } from "../ui/ConfirmDialog";
import PrimaryButton from "../PrimaryButton";
import { useTheme } from "../../src/ThemeContext";

/**
 * One-time community-guidelines acceptance before a user first posts or replies.
 *
 * Google Play's User Generated Content policy requires users to accept terms
 * defining objectionable content before they can create UGC. Bump the key's
 * version when the guidelines change materially so everyone re-accepts.
 */
const STORAGE_KEY = "community_guidelines_accepted_v1";

const GUIDELINES = [
  "Be respectful. No harassment, hate speech, threats or personal attacks.",
  "No sexual, violent or otherwise objectionable content.",
  "No spam, advertising or misleading information.",
  "Don't share other people's personal details without their consent.",
  "Reported content is reviewed by your society's admins and may be removed. Repeated violations can lead to your account being suspended.",
];

export function useCommunityGuidelines() {
  const { theme } = useTheme();
  const [visible, setVisible] = useState(false);
  const pending = useRef<(() => void) | null>(null);

  /** Runs `action` immediately if the guidelines were already accepted,
   *  otherwise shows the dialog and runs it after the user agrees. */
  const requireAccepted = useCallback(async (action: () => void) => {
    let accepted = false;
    try {
      accepted = (await AsyncStorage.getItem(STORAGE_KEY)) === "true";
    } catch {}
    if (accepted) {
      action();
      return;
    }
    pending.current = action;
    setVisible(true);
  }, []);

  const close = () => {
    pending.current = null;
    setVisible(false);
  };

  const accept = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, "true");
    } catch {}
    const action = pending.current;
    pending.current = null;
    setVisible(false);
    action?.();
  };

  const dialog = (
    <ConfirmDialog visible={visible} onClose={close}>
      <DialogTitle>Community guidelines</DialogTitle>
      <ScrollView style={{ maxHeight: 320 }}>
        <Text style={{ fontSize: 14, color: theme.textSecondary, marginBottom: 12, lineHeight: 20 }}>
          Before posting, please agree to keep this community safe:
        </Text>
        {GUIDELINES.map((g) => (
          <Text key={g} style={{ fontSize: 14, color: theme.textSecondary, marginBottom: 8, lineHeight: 20 }}>
            {"•  "}
            {g}
          </Text>
        ))}
        <Text style={{ fontSize: 14, color: theme.textSecondary, marginTop: 4, marginBottom: 20, lineHeight: 20 }}>
          There is zero tolerance for objectionable content or abusive users. Use Report on any post or reply that breaks these rules.
        </Text>
      </ScrollView>
      <DialogActions>
        <PrimaryButton title="Cancel" variant="ghost" size="md" onPress={close} />
        <PrimaryButton title="I agree" size="md" onPress={accept} />
      </DialogActions>
    </ConfirmDialog>
  );

  return { requireAccepted, dialog };
}
