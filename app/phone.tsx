import { getAuth, signInWithPhoneNumber } from "@react-native-firebase/auth";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "../components/ui/Text";
import OnboardingShell from "../components/brand/OnboardingShell";
import { DISABLE_APP_VERIFICATION } from "../src/config";
import { setConfirmation } from "../src/firebaseConfirmation";
import { makePhoneStyles } from "../styles/phone.styles";
import { useT } from "../src/useT";
import { useTheme } from "../src/ThemeContext";

export default function PhoneScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useMemo(() => makePhoneStyles(theme), [theme]);
  const t = useT();

  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Dev/test builds: bypass reCAPTCHA/Play Integrity so Firebase test numbers
  // work on locally-signed APKs (SHA not registered in Firebase). Set on mount,
  // not in the tap handler: the setter crosses to native asynchronously, and set
  // right before signInWithPhoneNumber the first request after launch could go
  // out without it and fail with auth/missing-client-identifier.
  useEffect(() => {
    if (DISABLE_APP_VERIFICATION) getAuth().settings.appVerificationDisabledForTesting = true;
  }, []);

  const handlePhoneChange = (text: string) => {
    const digitsOnly = text.replace(/[^0-9]/g, "");
    setPhone(digitsOnly);
    if (error) setError("");
  };

  const handleGetOtp = async () => {
    if (phone.length !== 10) {
      setError(t("phoneError"));
      return;
    }

    try {
      setLoading(true);
      setError("");

      const phoneWithCode = `+91${phone}`;

      // Re-asserted in case the screen was restored without a fresh mount.
      if (DISABLE_APP_VERIFICATION) {
        getAuth().settings.appVerificationDisabledForTesting = true;
      }

      const confirmation = await signInWithPhoneNumber(getAuth(), phoneWithCode);
      setConfirmation(confirmation);

      router.push({
        pathname: "/otp",
        params: { phone: phoneWithCode },
      });
    } catch (err: any) {
      console.error("❌ Firebase OTP error:", err);
      if (err.code === "auth/invalid-phone-number") {
        setError(t("signin.invalidPhone"));
      } else if (err.code === "auth/too-many-requests") {
        setError(t("signin.tooManyAttempts"));
      } else {
        setError(t("signin.sendFailed"));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <OnboardingShell>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Text style={styles.title}>{t("phoneTitle")}</Text>
        <Text style={styles.subtitle}>{t("phoneSubtitle")}</Text>

        <View style={styles.inputContainer}>
          <Text style={styles.countryCode}>+91</Text>
          <TextInput
            placeholder={t("phonePlaceholder")}
            keyboardType="number-pad"
            value={phone}
            onChangeText={handlePhoneChange}
            maxLength={10}
            style={styles.input}
            placeholderTextColor={theme.textTertiary}
          />
        </View>

        {error ? (
          <Text style={[styles.errorText, { marginTop: 8, fontSize: 13 }]}>
            {error}
          </Text>
        ) : null}

        <TouchableOpacity
          disabled={loading || phone.length !== 10}
          style={[
            styles.button,
            (phone.length !== 10 || loading) && styles.buttonDisabled,
          ]}
          onPress={handleGetOtp}
        >
          <Text
            style={[
              styles.buttonText,
              (phone.length !== 10 || loading) && styles.buttonTextDisabled,
            ]}
          >
            {loading ? t("signin.pleaseWait") : t("getOtp")}
          </Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </OnboardingShell>
  );
}
