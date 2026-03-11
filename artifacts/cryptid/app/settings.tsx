import React, { useState } from "react";
import {
  Alert,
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
import { useApp } from "@/context/AppContext";
import { COLORS } from "@/constants/colors";

export default function SettingsScreen() {
  const {
    channels,
    totalMessagesDestroyed,
    totalChannelsCreated,
    changePin,
    lock,
    wipeAll,
  } = useApp();
  const insets = useSafeAreaInsets();
  const [showChangePIN, setShowChangePIN] = useState(false);
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinSuccess, setPinSuccess] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const totalMessages = channels.reduce((acc, ch) => acc + ch.messages.length, 0);

  function handleChangePIN() {
    setPinError("");
    if (oldPin.length < 4 || newPin.length < 4) {
      setPinError("PIN must be 4 digits");
      return;
    }
    if (newPin !== confirmPin) {
      setPinError("PINs do not match");
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setPinError("PIN must be 4 digits (0-9)");
      return;
    }
    const ok = changePin(oldPin, newPin);
    if (!ok) {
      setPinError("Current PIN is incorrect");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setPinSuccess(true);
    setOldPin("");
    setNewPin("");
    setConfirmPin("");
    setTimeout(() => {
      setPinSuccess(false);
      setShowChangePIN(false);
    }, 1500);
  }

  function handleWipeAll() {
    Alert.alert(
      "Wipe All Data",
      "This will permanently delete all channels, messages, and reset your PIN. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Wipe Everything",
          style: "destructive",
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            wipeAll();
            router.replace("/");
          },
        },
      ]
    );
  }

  function handleLock() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    lock();
    router.replace("/");
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Feather name="arrow-left" size={20} color={COLORS.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: botPad + 20, paddingHorizontal: 16 }}
      >
        {/* Stats */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>PROTOCOL STATS</Text>
          <View style={styles.statsGrid}>
            <StatCard
              icon="message-square"
              value={totalMessages.toString()}
              label="Active Messages"
              color={COLORS.cyan}
            />
            <StatCard
              icon="zap"
              value={totalMessagesDestroyed.toString()}
              label="Destroyed"
              color={COLORS.red}
            />
            <StatCard
              icon="hash"
              value={channels.length.toString()}
              label="Channels"
              color={COLORS.green}
            />
            <StatCard
              icon="activity"
              value={totalChannelsCreated.toString()}
              label="Total Created"
              color={COLORS.orange}
            />
          </View>
        </View>

        {/* Security */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SECURITY</Text>
          <View style={styles.card}>
            <SettingsRow
              icon="key"
              label="Change Passcode"
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowChangePIN(!showChangePIN);
              }}
              rightContent={
                <Feather
                  name={showChangePIN ? "chevron-up" : "chevron-right"}
                  size={16}
                  color={COLORS.textSecondary}
                />
              }
            />
            {showChangePIN && (
              <View style={styles.changePinForm}>
                <PinInput
                  placeholder="Current PIN"
                  value={oldPin}
                  onChangeText={setOldPin}
                />
                <PinInput
                  placeholder="New PIN (4 digits)"
                  value={newPin}
                  onChangeText={setNewPin}
                />
                <PinInput
                  placeholder="Confirm New PIN"
                  value={confirmPin}
                  onChangeText={setConfirmPin}
                />
                {pinError ? (
                  <Text style={styles.pinError}>{pinError}</Text>
                ) : null}
                {pinSuccess ? (
                  <View style={styles.pinSuccess}>
                    <Feather name="check-circle" size={14} color={COLORS.green} />
                    <Text style={styles.pinSuccessText}>PIN changed successfully</Text>
                  </View>
                ) : null}
                <Pressable
                  onPress={handleChangePIN}
                  style={({ pressed }) => [
                    styles.applyBtn,
                    { opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <Text style={styles.applyBtnText}>Apply Change</Text>
                </Pressable>
              </View>
            )}

            <View style={styles.divider} />

            <SettingsRow
              icon="lock"
              label="Lock App"
              onPress={handleLock}
              rightContent={
                <Feather name="chevron-right" size={16} color={COLORS.textSecondary} />
              }
            />
          </View>
        </View>

        {/* Protocol */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>PROTOCOL</Text>
          <View style={styles.card}>
            <ProtocolInfo icon="shield" label="Encryption" value="AES-256" />
            <View style={styles.divider} />
            <ProtocolInfo icon="eye-off" label="Message Logging" value="Disabled" valueColor={COLORS.green} />
            <View style={styles.divider} />
            <ProtocolInfo icon="server" label="Data Storage" value="Local only" valueColor={COLORS.cyan} />
            <View style={styles.divider} />
            <ProtocolInfo icon="wifi-off" label="External Access" value="None" valueColor={COLORS.green} />
          </View>
        </View>

        {/* Danger zone */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: COLORS.red + "AA" }]}>DANGER ZONE</Text>
          <Pressable
            onPress={handleWipeAll}
            style={({ pressed }) => [
              styles.wipeBtn,
              { opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Feather name="trash-2" size={16} color={COLORS.red} />
            <Text style={styles.wipeBtnText}>Wipe All Data</Text>
          </Pressable>
          <Text style={styles.wipeWarning}>
            Permanently deletes all channels, messages, and resets PIN to default.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function StatCard({
  icon,
  value,
  label,
  color,
}: {
  icon: any;
  value: string;
  label: string;
  color: string;
}) {
  return (
    <View style={[statStyles.card, { borderColor: color + "30" }]}>
      <Feather name={icon} size={14} color={color} />
      <Text style={[statStyles.value, { color }]}>{value}</Text>
      <Text style={statStyles.label}>{label}</Text>
    </View>
  );
}

function SettingsRow({
  icon,
  label,
  onPress,
  rightContent,
}: {
  icon: any;
  label: string;
  onPress: () => void;
  rightContent?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        settingsStyles.row,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Feather name={icon} size={16} color={COLORS.cyan} />
      <Text style={settingsStyles.rowLabel}>{label}</Text>
      {rightContent}
    </Pressable>
  );
}

function ProtocolInfo({
  icon,
  label,
  value,
  valueColor,
}: {
  icon: any;
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={settingsStyles.protoRow}>
      <Feather name={icon} size={14} color={COLORS.textSecondary} />
      <Text style={settingsStyles.protoLabel}>{label}</Text>
      <Text style={[settingsStyles.protoValue, { color: valueColor ?? COLORS.textSecondary }]}>
        {value}
      </Text>
    </View>
  );
}

function PinInput({
  placeholder,
  value,
  onChangeText,
}: {
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
}) {
  return (
    <TextInput
      style={pinStyles.input}
      placeholder={placeholder}
      placeholderTextColor={COLORS.textDim}
      value={value}
      onChangeText={onChangeText}
      keyboardType="numeric"
      maxLength={4}
      secureTextEntry
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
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
  section: { marginTop: 28, gap: 12 },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.textDim,
    letterSpacing: 1.2,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    overflow: "hidden",
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderDim,
  },
  changePinForm: {
    padding: 14,
    gap: 10,
  },
  pinError: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: COLORS.red,
  },
  pinSuccess: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pinSuccessText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: COLORS.green,
  },
  applyBtn: {
    backgroundColor: COLORS.cyan,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 4,
  },
  applyBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.bg,
  },
  wipeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: COLORS.red + "15",
    borderWidth: 1,
    borderColor: COLORS.red + "40",
    borderRadius: 14,
    paddingVertical: 14,
  },
  wipeBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.red,
  },
  wipeWarning: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
    textAlign: "center",
    lineHeight: 16,
    marginTop: -4,
  },
});

const statStyles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: "45%",
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 4,
    alignItems: "flex-start",
  },
  value: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    marginTop: 4,
  },
  label: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
  },
});

const settingsStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: COLORS.text,
  },
  protoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  protoLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
  },
  protoValue: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});

const pinStyles = StyleSheet.create({
  input: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: COLORS.text,
  },
});
