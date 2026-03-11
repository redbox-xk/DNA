import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useApp } from "@/context/AppContext";
import { COLORS } from "@/constants/colors";

const KEYS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["", "0", "⌫"],
];

export default function PinScreen() {
  const { unlock } = useApp();
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  function shake() {
    setError(true);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 12, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -12, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start(() => {
      setTimeout(() => {
        setError(false);
        setPin("");
      }, 300);
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }

  function pressKey(key: string) {
    if (key === "⌫") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setPin((p) => p.slice(0, -1));
      return;
    }
    if (key === "") return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newPin = pin + key;
    setPin(newPin);
    if (newPin.length === 4) {
      setTimeout(() => {
        const ok = unlock(newPin);
        if (!ok) {
          shake();
        }
      }, 100);
    }
  }

  return (
    <Animated.View
      style={[
        styles.container,
        { paddingTop: topPad + 40, paddingBottom: botPad + 20 },
        { opacity: fadeAnim },
      ]}
    >
      {/* Logo */}
      <View style={styles.logo}>
        <View style={styles.shieldOuter}>
          <View style={styles.shieldInner}>
            <Feather name="shield" size={28} color={COLORS.cyan} />
          </View>
        </View>
        <Text style={styles.appName}>CryptId</Text>
        <Text style={styles.tagline}>Zero-trace encrypted messenger</Text>
      </View>

      {/* Dots */}
      <Animated.View
        style={[
          styles.dotsRow,
          { transform: [{ translateX: shakeAnim }] },
        ]}
      >
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                backgroundColor:
                  pin.length > i
                    ? error
                      ? COLORS.red
                      : COLORS.cyan
                    : COLORS.pin.dotEmpty,
                transform: [{ scale: pin.length > i ? 1.1 : 1 }],
              },
            ]}
          />
        ))}
      </Animated.View>

      {error && (
        <Text style={styles.errorText}>Incorrect PIN</Text>
      )}

      {/* Keypad */}
      <View style={styles.keypad}>
        {KEYS.map((row, ri) => (
          <View key={ri} style={styles.keyRow}>
            {row.map((key, ki) => (
              <KeyButton
                key={`${ri}-${ki}`}
                label={key}
                onPress={() => pressKey(key)}
                isBackspace={key === "⌫"}
                isEmpty={key === ""}
              />
            ))}
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

function KeyButton({
  label,
  onPress,
  isBackspace,
  isEmpty,
}: {
  label: string;
  onPress: () => void;
  isBackspace: boolean;
  isEmpty: boolean;
}) {
  if (isEmpty) return <View style={styles.keyEmpty} />;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        {
          backgroundColor: pressed ? COLORS.bgElevated : COLORS.bgCard,
          borderColor: pressed ? COLORS.cyan + "40" : COLORS.border,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        },
      ]}
    >
      {isBackspace ? (
        <Feather name="delete" size={22} color={COLORS.textSecondary} />
      ) : (
        <Text style={styles.keyText}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "space-between",
  },
  logo: {
    alignItems: "center",
    gap: 12,
  },
  shieldOuter: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.5,
    borderColor: COLORS.cyan + "30",
    alignItems: "center",
    justifyContent: "center",
  },
  shieldInner: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.bgElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  appName: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: COLORS.text,
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    letterSpacing: 0.2,
  },
  dotsRow: {
    flexDirection: "row",
    gap: 16,
    marginVertical: 8,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: COLORS.red,
    marginTop: -16,
  },
  keypad: {
    width: "100%",
    paddingHorizontal: 40,
    gap: 12,
  },
  keyRow: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "center",
  },
  key: {
    flex: 1,
    height: 64,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    maxWidth: 100,
    overflow: "hidden",
  },
  keyEmpty: {
    flex: 1,
    height: 64,
    maxWidth: 100,
  },
  keyText: {
    fontSize: 22,
    fontFamily: "Inter_500Medium",
    color: COLORS.text,
  },
});
