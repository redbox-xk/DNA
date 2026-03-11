import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { COLORS, DNA } from "@/constants/colors";
import DNAHelix from "@/components/DNAHelix";

async function apiPost(path: string, body: object) {
  const res = await fetch(`/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

async function downloadRecoveryKey(
  username: string,
  recoveryKey: string
): Promise<void> {
  const content = `DNA MESSENGER — ACCOUNT RECOVERY KEY
=====================================
Username: ${username}
Recovery Key: ${recoveryKey}
Generated: ${new Date().toISOString()}

KEEP THIS FILE SAFE AND SECRET.
This key is used to recover your account if you forget your password.
DNA Messenger cannot recover your account without this key.
=====================================`;

  if (Platform.OS === "web") {
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dna-recovery-${username}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const path = `${FileSystem.documentDirectory}dna-recovery-${username}.txt`;
  await FileSystem.writeAsStringAsync(path, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(path, {
      mimeType: "text/plain",
      dialogTitle: "Save your DNA Recovery Key",
    });
  } else {
    Alert.alert(
      "Recovery Key Saved",
      `Your recovery key has been saved to:\n${path}`
    );
  }
}

export default function RegisterScreen() {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [step, setStep] = useState<"form" | "key">("form");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [registeredData, setRegisteredData] = useState<{
    token: string;
    user: any;
  } | null>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top + 20;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom + 20;

  async function handleRegister() {
    if (!username.trim()) {
      Alert.alert("Error", "Username is required");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Error", "Password must be at least 6 characters");
      return;
    }
    if (password !== confirmPass) {
      Alert.alert("Error", "Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const data = await apiPost("/auth/register", {
        username: username.trim().toLowerCase(),
        password,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRecoveryKey(data.recoveryKey);
      setRegisteredData({ token: data.token, user: data.user });
      setStep("key");
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Registration Failed", e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDownloadAndContinue() {
    if (!registeredData) return;
    try {
      await downloadRecoveryKey(registeredData.user.username, recoveryKey);
    } catch {}
    await login(registeredData.token, registeredData.user);
    router.replace("/(tabs)");
  }

  if (step === "key") {
    return (
      <View style={[styles.container, { paddingTop: topPad, paddingBottom: botPad }]}>
        <View style={styles.keyScreen}>
          <View style={styles.keyIconBg}>
            <Feather name="shield" size={32} color={COLORS.primary} />
          </View>
          <Text style={styles.keyTitle}>Your Recovery Key</Text>
          <Text style={styles.keySubtitle}>
            This is the ONLY way to recover your account if you forget your password.
            Download and store it somewhere safe.
          </Text>

          <View style={styles.keyBox}>
            <Text style={styles.keyText} selectable>
              {recoveryKey}
            </Text>
          </View>

          <View style={styles.keyWarningBox}>
            <Feather name="alert-triangle" size={14} color={COLORS.warning} />
            <Text style={styles.keyWarning}>
              You will NOT be shown this key again. Download it now.
            </Text>
          </View>

          {/* DNA base pair color indicators */}
          <View style={styles.dnaColors}>
            {Object.entries(DNA).map(([base, color]) => (
              <View key={base} style={[styles.dnaColorDot, { backgroundColor: color }]} />
            ))}
          </View>

          <Pressable
            onPress={handleDownloadAndContinue}
            style={({ pressed }) => [
              styles.downloadBtn,
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Feather name="download" size={18} color="#fff" />
            <Text style={styles.downloadBtnText}>Download & Continue</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad, paddingBottom: botPad },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Back */}
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Feather name="arrow-left" size={20} color={COLORS.text} />
        </Pressable>

        {/* Hero */}
        <View style={styles.hero}>
          <DNAHelix height={120} speed={2000} />
          <Text style={styles.appName}>Create Account</Text>
          <Text style={styles.tagline}>
            Join the network. Your identity, encrypted.
          </Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <View>
            <Text style={styles.fieldLabel}>USERNAME</Text>
            <View style={styles.inputWrapper}>
              <Feather name="user" size={15} color={COLORS.textDim} />
              <TextInput
                style={styles.input}
                placeholder="letters, numbers, underscores"
                placeholderTextColor={COLORS.textDim}
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={24}
              />
            </View>
            <Text style={styles.fieldHint}>3–24 characters, no spaces</Text>
          </View>

          <View>
            <Text style={styles.fieldLabel}>PASSWORD</Text>
            <View style={styles.inputWrapper}>
              <Feather name="lock" size={15} color={COLORS.textDim} />
              <TextInput
                style={styles.input}
                placeholder="Min 6 characters"
                placeholderTextColor={COLORS.textDim}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPass}
              />
              <Pressable onPress={() => setShowPass((v) => !v)}>
                <Feather
                  name={showPass ? "eye-off" : "eye"}
                  size={16}
                  color={COLORS.textDim}
                />
              </Pressable>
            </View>
          </View>

          <View>
            <Text style={styles.fieldLabel}>CONFIRM PASSWORD</Text>
            <View style={styles.inputWrapper}>
              <Feather name="lock" size={15} color={COLORS.textDim} />
              <TextInput
                style={styles.input}
                placeholder="Repeat password"
                placeholderTextColor={COLORS.textDim}
                value={confirmPass}
                onChangeText={setConfirmPass}
                secureTextEntry
              />
              {confirmPass.length > 0 && (
                <Feather
                  name={password === confirmPass ? "check-circle" : "x-circle"}
                  size={16}
                  color={
                    password === confirmPass ? COLORS.success : COLORS.error
                  }
                />
              )}
            </View>
          </View>

          {/* Info box */}
          <View style={styles.infoBox}>
            <Feather name="info" size={13} color={COLORS.primary} />
            <Text style={styles.infoText}>
              After registration, you'll receive a recovery key. Download and
              save it — it's the only way to recover your account.
            </Text>
          </View>

          <Pressable
            onPress={handleRegister}
            disabled={loading}
            style={({ pressed }) => [
              styles.submitBtn,
              { opacity: loading ? 0.7 : pressed ? 0.85 : 1 },
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Feather name="user-plus" size={16} color="#fff" />
                <Text style={styles.submitBtnText}>Create Account</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.footerLink}>Sign in</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { paddingHorizontal: 24, gap: 20 },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: { alignItems: "center", gap: 10 },
  appName: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: COLORS.text,
    letterSpacing: -0.8,
  },
  tagline: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    textAlign: "center",
  },
  form: { gap: 16 },
  fieldLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.textDim,
    letterSpacing: 1,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: COLORS.text,
  },
  fieldHint: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
    marginTop: 4,
    paddingLeft: 2,
  },
  infoBox: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.primary + "30",
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: COLORS.primary,
    lineHeight: 18,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
  },
  submitBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    alignItems: "center",
  },
  footerText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
  },
  footerLink: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.primary,
  },
  // Key screen
  keyScreen: {
    flex: 1,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
  keyIconBg: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  keyTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: COLORS.text,
    textAlign: "center",
  },
  keySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  keyBox: {
    width: "100%",
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
  },
  keyText: {
    fontSize: 12,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
    color: COLORS.text,
    letterSpacing: 0.5,
    lineHeight: 20,
  },
  keyWarningBox: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    backgroundColor: COLORS.warning + "15",
    borderRadius: 10,
    padding: 12,
    width: "100%",
    borderWidth: 1,
    borderColor: COLORS.warning + "40",
  },
  keyWarning: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: COLORS.warning,
    lineHeight: 18,
  },
  dnaColors: {
    flexDirection: "row",
    gap: 8,
  },
  dnaColorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  downloadBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 28,
    width: "100%",
  },
  downloadBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
