import React, { useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useApp, BurnTimer } from "@/context/AppContext";
import { COLORS } from "@/constants/colors";

const BURN_OPTIONS: { label: string; value: BurnTimer; color: string; desc: string }[] = [
  { label: "30s", value: 30, color: COLORS.red, desc: "Self-destructs in 30 seconds" },
  { label: "1 min", value: 60, color: COLORS.orange, desc: "Self-destructs in 1 minute" },
  { label: "5 min", value: 300, color: COLORS.orange, desc: "Self-destructs in 5 minutes" },
  { label: "1 hour", value: 3600, color: COLORS.cyan, desc: "Self-destructs in 1 hour" },
  { label: "24 hours", value: 86400, color: COLORS.green, desc: "Self-destructs in 24 hours" },
  { label: "Never", value: -1, color: COLORS.textSecondary, desc: "Messages persist forever" },
];

export default function NewChannelScreen() {
  const { createChannel } = useApp();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);
  const [name, setName] = useState("");
  const [burnTimer, setBurnTimer] = useState<BurnTimer>(300);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const ch = createChannel(trimmed, burnTimer);
    router.replace({ pathname: "/chat/[id]", params: { id: ch.id } });
  }

  const selected = BURN_OPTIONS.find((o) => o.value === burnTimer);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Feather name="x" size={20} color={COLORS.textSecondary} />
        </Pressable>
        <Text style={styles.headerTitle}>New Channel</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: botPad + 20 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Contact name */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>CONTACT NAME</Text>
          <View style={styles.inputWrapper}>
            <Feather name="user" size={16} color={COLORS.textSecondary} style={{ marginRight: 10 }} />
            <TextInput
              ref={inputRef}
              style={styles.input}
              placeholder="Enter contact name..."
              placeholderTextColor={COLORS.textDim}
              value={name}
              onChangeText={setName}
              autoFocus
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={handleCreate}
            />
          </View>
        </View>

        {/* Burn timer */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SELF-DESTRUCT TIMER</Text>
          <Text style={styles.sectionDesc}>
            Messages auto-delete after this duration
          </Text>

          <View style={styles.burnGrid}>
            {BURN_OPTIONS.map((opt) => {
              const isSelected = opt.value === burnTimer;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setBurnTimer(opt.value);
                  }}
                  style={({ pressed }) => [
                    styles.burnOption,
                    isSelected && {
                      borderColor: opt.color,
                      backgroundColor: opt.color + "15",
                    },
                    { opacity: pressed ? 0.75 : 1 },
                  ]}
                >
                  <View style={[styles.burnColorDot, { backgroundColor: opt.color }]} />
                  <Text
                    style={[
                      styles.burnLabel,
                      { color: isSelected ? opt.color : COLORS.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {isSelected && (
                    <Feather
                      name="check"
                      size={12}
                      color={opt.color}
                      style={{ marginLeft: "auto" }}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>

          {selected && (
            <View style={styles.selectedInfo}>
              <Feather name="info" size={12} color={COLORS.textSecondary} />
              <Text style={styles.selectedInfoText}>{selected.desc}</Text>
            </View>
          )}
        </View>

        {/* Protocol info */}
        <View style={styles.protocolCard}>
          <Feather name="shield" size={14} color={COLORS.cyan} />
          <Text style={styles.protocolText}>
            All messages are encrypted end-to-end. No logs, no traces, no third-party access.
          </Text>
        </View>
      </ScrollView>

      {/* Create button */}
      <View style={[styles.footer, { paddingBottom: botPad + 12 }]}>
        <Pressable
          onPress={handleCreate}
          disabled={!name.trim()}
          style={({ pressed }) => [
            styles.createBtn,
            { opacity: !name.trim() ? 0.4 : pressed ? 0.85 : 1 },
          ]}
        >
          <Feather name="lock" size={16} color={COLORS.bg} />
          <Text style={styles.createBtnText}>Open Encrypted Channel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderDim,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
  },
  scroll: {
    flex: 1,
    paddingHorizontal: 16,
  },
  section: {
    marginTop: 28,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.textDim,
    letterSpacing: 1.2,
  },
  sectionDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    marginTop: -4,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: COLORS.text,
  },
  burnGrid: {
    gap: 8,
  },
  burnOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  burnColorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  burnLabel: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  selectedInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  selectedInfoText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
  },
  protocolCard: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    marginTop: 28,
    backgroundColor: COLORS.cyan + "0D",
    borderWidth: 1,
    borderColor: COLORS.cyan + "25",
    borderRadius: 12,
    padding: 14,
  },
  protocolText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderDim,
  },
  createBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: COLORS.cyan,
    borderRadius: 16,
    paddingVertical: 16,
  },
  createBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.bg,
  },
});
