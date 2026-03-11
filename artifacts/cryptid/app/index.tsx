import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  Vibration,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useApp } from "@/context/AppContext";
import { COLORS } from "@/constants/colors";
import ConversationList from "@/components/ConversationList";
import PinScreen from "@/components/PinScreen";

export default function IndexScreen() {
  const { isLocked } = useApp();
  const insets = useSafeAreaInsets();

  if (isLocked) {
    return <PinScreen />;
  }

  return <MainScreen insets={insets} />;
}

function MainScreen({ insets }: { insets: ReturnType<typeof useSafeAreaInsets> }) {
  const { channels, deleteChannel, lock } = useApp();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logoBadge}>
            <Feather name="shield" size={16} color={COLORS.cyan} />
          </View>
          <Text style={styles.headerTitle}>CryptId</Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/settings");
            }}
            style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="settings" size={20} color={COLORS.textSecondary} />
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push("/new-channel");
            }}
            style={({ pressed }) => [styles.newBtn, { opacity: pressed ? 0.8 : 1 }]}
          >
            <Feather name="plus" size={18} color={COLORS.bg} />
          </Pressable>
        </View>
      </View>

      {/* Status bar */}
      <View style={styles.statusBar}>
        <View style={styles.statusDot} />
        <Text style={styles.statusText}>
          {channels.length} encrypted {channels.length === 1 ? "channel" : "channels"}
        </Text>
        <View style={styles.statusSep} />
        <Feather name="lock" size={10} color={COLORS.green} />
        <Text style={[styles.statusText, { color: COLORS.green, marginLeft: 4 }]}>E2E</Text>
      </View>

      {/* Conversation list */}
      <ConversationList bottomPad={botPad} />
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
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.cyan + "40",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  newBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.cyan,
    alignItems: "center",
    justifyContent: "center",
  },
  statusBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.green,
  },
  statusText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: COLORS.textSecondary,
    letterSpacing: 0.3,
  },
  statusSep: {
    width: 1,
    height: 10,
    backgroundColor: COLORS.border,
    marginHorizontal: 2,
  },
});
