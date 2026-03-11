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
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { COLORS, DNA } from "@/constants/colors";
import DNAHelix from "@/components/DNAHelix";

const API = process.env.EXPO_PUBLIC_DOMAIN
  ? ""
  : "";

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

export default function LoginScreen() {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"login" | "recover">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top + 20;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom + 20;

  async function handleLogin() {
    if (!username.trim() || !password) return;
    setLoading(true);
    try {
      const data = await apiPost("/auth/login", {
        username: username.trim(),
        password,
      });
      await login(data.token, data.user);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Login Failed", e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRecover() {
    if (!username.trim() || !recoveryKey.trim() || !newPassword) return;
    setLoading(true);
    try {
      const data = await apiPost("/auth/recover", {
        username: username.trim(),
        recoveryKey: recoveryKey.trim(),
        newPassword,
      });
      await login(data.token, data.user);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Recovery Failed", e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container]}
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
        {/* Header */}
        <View style={styles.hero}>
          <DNAHelix height={160} speed={2500} />
          <View style={styles.heroText}>
            <Text style={styles.appName}>DNA</Text>
            <Text style={styles.tagline}>Decentralized Network Access</Text>
          </View>
        </View>

        {/* Tab toggle */}
        <View style={styles.tabs}>
          {(["login", "recover"] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
            >
              <Text
                style={[styles.tabBtnText, tab === t && styles.tabBtnTextActive]}
              >
                {t === "login" ? "Sign In" : "Recover"}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Form */}
        <View style={styles.form}>
          <DNAInput
            icon="user"
            placeholder="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
          />

          {tab === "login" ? (
            <View style={styles.passRow}>
              <View style={{ flex: 1 }}>
                <DNAInput
                  icon="lock"
                  placeholder="Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPass}
                />
              </View>
              <Pressable
                onPress={() => setShowPass((v) => !v)}
                style={styles.eyeBtn}
              >
                <Feather
                  name={showPass ? "eye-off" : "eye"}
                  size={18}
                  color={COLORS.textSecondary}
                />
              </Pressable>
            </View>
          ) : (
            <>
              <DNAInput
                icon="key"
                placeholder="Recovery Key (from your .txt file)"
                value={recoveryKey}
                onChangeText={setRecoveryKey}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <DNAInput
                icon="lock"
                placeholder="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
              />
            </>
          )}

          <Pressable
            onPress={tab === "login" ? handleLogin : handleRecover}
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
                <Feather
                  name={tab === "login" ? "log-in" : "shield"}
                  size={16}
                  color="#fff"
                />
                <Text style={styles.submitBtnText}>
                  {tab === "login" ? "Sign In" : "Recover Account"}
                </Text>
              </>
            )}
          </Pressable>
        </View>

        {/* Register link */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>New to DNA?</Text>
          <Pressable onPress={() => router.push("/register")}>
            <Text style={styles.footerLink}>Create account</Text>
          </Pressable>
        </View>

        {/* DNA base pair legend */}
        <View style={styles.legend}>
          {Object.entries(DNA).map(([base, color]) => (
            <View key={base} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: color }]} />
              <Text style={styles.legendText}>{base}</Text>
            </View>
          ))}
          <Text style={styles.legendCaption}>E2E Encrypted</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DNAInput({
  icon,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  autoCapitalize,
  autoCorrect,
}: {
  icon: any;
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  secureTextEntry?: boolean;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoCorrect?: boolean;
}) {
  return (
    <View style={inputStyles.wrapper}>
      <Feather name={icon} size={16} color={COLORS.textDim} style={inputStyles.icon} />
      <TextInput
        style={inputStyles.input}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textDim}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize ?? "sentences"}
        autoCorrect={autoCorrect}
      />
    </View>
  );
}

const inputStyles = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  icon: {},
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: COLORS.text,
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: {
    paddingHorizontal: 24,
    gap: 20,
  },
  hero: {
    alignItems: "center",
    gap: 16,
    paddingVertical: 8,
  },
  heroText: {
    alignItems: "center",
    gap: 4,
  },
  appName: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    color: COLORS.text,
    letterSpacing: -1.5,
  },
  tagline: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    letterSpacing: 0.3,
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: COLORS.bgElevated,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  tabBtnActive: {
    backgroundColor: COLORS.bg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: COLORS.textSecondary,
  },
  tabBtnTextActive: {
    color: COLORS.text,
    fontFamily: "Inter_600SemiBold",
  },
  form: { gap: 12 },
  passRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  eyeBtn: {
    width: 48,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 4,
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
  legend: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingTop: 8,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.textDim,
  },
  legendCaption: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
    marginLeft: 4,
  },
});
