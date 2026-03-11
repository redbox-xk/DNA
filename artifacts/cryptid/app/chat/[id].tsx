import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useApp, Message, BurnTimer } from "@/context/AppContext";
import { COLORS } from "@/constants/colors";

function getBurnLabel(timer: BurnTimer): string {
  if (timer === -1) return "Never";
  if (timer < 60) return `${timer}s`;
  if (timer < 3600) return `${timer / 60}m`;
  if (timer < 86400) return `${timer / 3600}h`;
  return "24h";
}

function getBurnColor(timer: BurnTimer): string {
  if (timer === -1) return COLORS.textSecondary;
  if (timer <= 60) return COLORS.red;
  if (timer <= 300) return COLORS.orange;
  if (timer <= 3600) return COLORS.cyan;
  return COLORS.green;
}

function formatTime(ms: number): string {
  const sec = Math.ceil(ms / 1000);
  if (sec >= 86400) return `${Math.ceil(sec / 86400)}d`;
  if (sec >= 3600) return `${Math.ceil(sec / 3600)}h`;
  if (sec >= 60) return `${Math.ceil(sec / 60)}m`;
  return `${sec}s`;
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getChannel, sendMessage, burnAllMessages, deleteChannel } = useApp();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);
  const [text, setText] = useState("");
  const [, forceUpdate] = useState(0);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  // Re-render every second for countdown timers
  useEffect(() => {
    const interval = setInterval(() => forceUpdate((n) => n + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const channel = getChannel(id ?? "");

  if (!channel) {
    return (
      <View style={[styles.container, { paddingTop: topPad }]}>
        <View style={styles.notFound}>
          <Feather name="alert-circle" size={28} color={COLORS.textDim} />
          <Text style={styles.notFoundText}>Channel not found</Text>
          <Pressable onPress={() => router.back()} style={styles.goBack}>
            <Text style={styles.goBackText}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed || !id) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    sendMessage(id, trimmed);
    setText("");
    inputRef.current?.focus();
  }

  function handleBurnAll() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    burnAllMessages(id!);
  }

  function handleDelete() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    deleteChannel(id!);
    router.back();
  }

  const burnColor = getBurnColor(channel.burnTimer);
  const burnLabel = getBurnLabel(channel.burnTimer);
  const reversedMessages = [...channel.messages].reverse();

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

        <View style={styles.headerCenter}>
          <Text style={styles.headerName} numberOfLines={1}>
            {channel.name}
          </Text>
          <View style={styles.headerMeta}>
            <Feather name="clock" size={10} color={burnColor} />
            <Text style={[styles.headerBurn, { color: burnColor }]}>
              {burnLabel} burn
            </Text>
            <View style={styles.headerSep} />
            <Feather name="lock" size={10} color={COLORS.green} />
            <Text style={styles.headerEncrypted}>encrypted</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={handleBurnAll}
            style={({ pressed }) => [styles.actionBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="zap" size={16} color={COLORS.orange} />
          </Pressable>
          <Pressable
            onPress={handleDelete}
            style={({ pressed }) => [styles.actionBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="trash-2" size={16} color={COLORS.red} />
          </Pressable>
        </View>
      </View>

      {/* Chat area */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <FlatList
          data={reversedMessages}
          keyExtractor={(item) => item.id}
          inverted
          contentContainerStyle={[
            styles.messageList,
            { paddingBottom: 12 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<EmptyChat name={channel.name} />}
          renderItem={({ item }) => <MessageBubble message={item} />}
        />

        {/* Input bar */}
        <View
          style={[
            styles.inputBar,
            { paddingBottom: botPad > 0 ? botPad : 12 },
          ]}
        >
          <View style={styles.inputWrapper}>
            <Feather name="lock" size={14} color={COLORS.textDim} style={{ marginRight: 8 }} />
            <TextInput
              ref={inputRef}
              style={styles.input}
              placeholder="Encrypted message..."
              placeholderTextColor={COLORS.textDim}
              value={text}
              onChangeText={setText}
              multiline
              maxLength={2000}
              returnKeyType="send"
              blurOnSubmit={false}
              onSubmitEditing={handleSend}
            />
          </View>
          <Pressable
            onPress={handleSend}
            disabled={!text.trim()}
            style={({ pressed }) => [
              styles.sendBtn,
              {
                backgroundColor: text.trim() ? COLORS.cyan : COLORS.bgElevated,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Feather
              name="send"
              size={16}
              color={text.trim() ? COLORS.bg : COLORS.textDim}
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const now = Date.now();
  const timeLeft = message.expiresAt ? message.expiresAt - now : null;
  const isExpiringSoon = timeLeft !== null && timeLeft < 10000;
  const urgentColor = isExpiringSoon ? COLORS.red : COLORS.textDim;

  return (
    <View
      style={[
        styles.bubbleRow,
        message.isOutgoing ? styles.bubbleRowOut : styles.bubbleRowIn,
      ]}
    >
      {!message.isOutgoing && (
        <View style={styles.bubbleAvatar}>
          <Feather name="user" size={10} color={COLORS.textDim} />
        </View>
      )}
      <View
        style={[
          styles.bubble,
          message.isOutgoing ? styles.bubbleOut : styles.bubbleIn,
        ]}
      >
        <Text style={styles.bubbleText}>{message.text}</Text>
        <View style={styles.bubbleMeta}>
          {timeLeft !== null ? (
            <View style={styles.timerTag}>
              <Feather name="clock" size={9} color={urgentColor} />
              <Text style={[styles.timerText, { color: urgentColor }]}>
                {formatTime(Math.max(0, timeLeft))}
              </Text>
            </View>
          ) : (
            <Text style={styles.neverText}>never</Text>
          )}
          <Feather name="check" size={10} color={COLORS.textDim} />
        </View>
      </View>
    </View>
  );
}

function EmptyChat({ name }: { name: string }) {
  return (
    <View style={styles.emptyChat}>
      <View style={styles.emptyChatIcon}>
        <Feather name="shield" size={20} color={COLORS.textDim} />
      </View>
      <Text style={styles.emptyChatTitle}>Encrypted channel open</Text>
      <Text style={styles.emptyChatSub}>
        Messages to {name} are end-to-end encrypted and will self-destruct
      </Text>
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
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderDim,
    gap: 10,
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
  headerCenter: {
    flex: 1,
    gap: 3,
  },
  headerName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
  },
  headerMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  headerBurn: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  headerSep: {
    width: 1,
    height: 8,
    backgroundColor: COLORS.border,
    marginHorizontal: 2,
  },
  headerEncrypted: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: COLORS.green,
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  messageList: {
    paddingHorizontal: 14,
    paddingTop: 14,
    flexGrow: 1,
  },
  bubbleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 10,
    gap: 8,
  },
  bubbleRowOut: {
    justifyContent: "flex-end",
  },
  bubbleRowIn: {
    justifyContent: "flex-start",
  },
  bubbleAvatar: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  bubble: {
    maxWidth: "78%",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  bubbleOut: {
    backgroundColor: COLORS.bubble.outgoing,
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.cyan + "25",
  },
  bubbleIn: {
    backgroundColor: COLORS.bubble.incoming,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bubbleText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: COLORS.text,
    lineHeight: 21,
  },
  bubbleMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  timerTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  timerText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  neverText: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderDim,
    backgroundColor: COLORS.bg,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxHeight: 120,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: COLORS.text,
    maxHeight: 100,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  notFoundText: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: COLORS.textSecondary,
  },
  goBack: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: COLORS.bgCard,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  goBackText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: COLORS.text,
  },
  emptyChat: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
    gap: 10,
    transform: [{ scaleY: -1 }],
  },
  emptyChatIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyChatTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.textSecondary,
  },
  emptyChatSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
    textAlign: "center",
    lineHeight: 19,
  },
});
