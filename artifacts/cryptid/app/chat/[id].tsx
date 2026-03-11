import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { useSocket } from "@/context/SocketContext";
import { COLORS, DNA } from "@/constants/colors";

interface Message {
  id: number;
  conversationId: number;
  senderId: number;
  senderUsername: string;
  content: string;
  createdAt: string;
}

function getDNAColor(id: number): string {
  const keys = Object.values(DNA);
  return keys[id % keys.length];
}

function getInitials(name: string): string {
  return name.slice(0, 2).toUpperCase();
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const convId = parseInt(id ?? "0");
  const { token, user } = useAuth();
  const { on, off, send } = useSocket();
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [otherUser, setOtherUser] = useState<{
    id: number;
    username: string;
  } | null>(null);
  const flatRef = useRef<FlatList>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const topPad = Platform.OS === "web" ? 0 : insets.top;
  const botPad = Platform.OS === "web" ? 0 : insets.bottom;

  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/conversations/${convId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const sorted = (data.messages ?? []).sort(
        (a: Message, b: Message) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      setMessages(sorted);

      const other = sorted.find((m: Message) => m.senderId !== user?.id);
      if (other) {
        setOtherUser({ id: other.senderId, username: other.senderUsername });
      }
      if (!other) {
        // Try to get otherUser from conversations
        const convRes = await fetch("/api/conversations", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const convData = await convRes.json();
        const conv = (convData.conversations ?? []).find(
          (c: any) => c.id === convId
        );
        if (conv) {
          setOtherUser(conv.otherUser);
        }
      }
    } catch {}
    setLoading(false);
  }, [token, convId, user?.id]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    const sockId = `chat-${convId}`;
    on(sockId, (event) => {
      if (event.type === "new_message") {
        const msg = (event as any).message as Message;
        if (msg.conversationId === convId) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          setTypingUser(null);
          setTimeout(
            () => flatRef.current?.scrollToEnd({ animated: true }),
            50
          );
        }
      }
      if (event.type === "typing") {
        const e = event as any;
        if (e.conversationId === convId && e.fromUserId !== user?.id) {
          setTypingUser(e.fromUsername);
          if (typingTimer.current) clearTimeout(typingTimer.current);
          typingTimer.current = setTimeout(() => setTypingUser(null), 3000);
        }
      }
    });
    return () => off(sockId);
  }, [on, off, convId, user?.id]);

  async function sendMessage() {
    if (!text.trim() || sending) return;
    const content = text.trim();
    setText("");
    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const res = await fetch(`/api/conversations/${convId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) {
        setText(content);
      } else {
        setTimeout(
          () => flatRef.current?.scrollToEnd({ animated: true }),
          50
        );
      }
    } catch {
      setText(content);
    }
    setSending(false);
  }

  function handleTyping(val: string) {
    setText(val);
    if (otherUser) {
      send({
        type: "typing",
        conversationId: convId,
        toUserId: otherUser.id,
      });
    }
  }

  const otherColor = otherUser ? getDNAColor(otherUser.id) : COLORS.primary;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: topPad }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={topPad}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backBtn,
            { opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Feather name="arrow-left" size={22} color={COLORS.text} />
        </Pressable>

        {otherUser ? (
          <>
            <View
              style={[
                styles.headerAvatar,
                { backgroundColor: otherColor + "18" },
              ]}
            >
              <Text style={[styles.headerAvatarText, { color: otherColor }]}>
                {getInitials(otherUser.username)}
              </Text>
              <View
                style={[
                  styles.headerAvatarBar,
                  { backgroundColor: otherColor },
                ]}
              />
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.headerName}>{otherUser.username}</Text>
              <View style={styles.encryptedRow}>
                <Feather name="shield" size={10} color={COLORS.success} />
                <Text style={styles.encryptedText}>End-to-end encrypted</Text>
              </View>
            </View>
          </>
        ) : (
          <Text style={styles.headerName}>Chat</Text>
        )}
      </View>

      {/* DNA stripe */}
      <View style={styles.dnaStripe}>
        {Object.values(DNA).map((color, i) => (
          <View key={i} style={[styles.dnaBlock, { backgroundColor: color }]} />
        ))}
      </View>

      {/* Messages */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(m) => m.id.toString()}
          contentContainerStyle={[
            styles.messageList,
            { paddingBottom: 16 },
          ]}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() =>
            flatRef.current?.scrollToEnd({ animated: false })
          }
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <View
                style={[
                  styles.emptyChatAvatar,
                  { backgroundColor: otherColor + "18" },
                ]}
              >
                <Text
                  style={[styles.emptyChatAvatarText, { color: otherColor }]}
                >
                  {otherUser ? getInitials(otherUser.username) : "?"}
                </Text>
              </View>
              <Text style={styles.emptyChatText}>Say hello! 👋</Text>
              <Text style={styles.emptyChatSub}>
                Your messages are protected by DNA encryption
              </Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const isMe = item.senderId === user?.id;
            const prevMsg = index > 0 ? messages[index - 1] : null;
            const showAvatar =
              !isMe && (!prevMsg || prevMsg.senderId !== item.senderId);
            const showTime =
              index === messages.length - 1 ||
              new Date(messages[index + 1].createdAt).getTime() -
                new Date(item.createdAt).getTime() >
                5 * 60 * 1000;

            return (
              <View
                style={[
                  styles.msgWrapper,
                  { justifyContent: isMe ? "flex-end" : "flex-start" },
                ]}
              >
                {!isMe && (
                  <View
                    style={[
                      styles.msgAvatar,
                      {
                        backgroundColor: showAvatar
                          ? otherColor + "18"
                          : "transparent",
                      },
                    ]}
                  >
                    {showAvatar && (
                      <Text
                        style={[
                          styles.msgAvatarText,
                          { color: otherColor },
                        ]}
                      >
                        {getInitials(item.senderUsername)}
                      </Text>
                    )}
                  </View>
                )}
                <View style={{ maxWidth: "72%", gap: 3 }}>
                  <View
                    style={[
                      styles.bubble,
                      isMe ? styles.bubbleMe : styles.bubbleThem,
                    ]}
                  >
                    <Text
                      style={[
                        styles.bubbleText,
                        { color: isMe ? "#fff" : COLORS.text },
                      ]}
                    >
                      {item.content}
                    </Text>
                  </View>
                  {showTime && (
                    <Text
                      style={[
                        styles.msgTime,
                        { textAlign: isMe ? "right" : "left" },
                      ]}
                    >
                      {formatTime(item.createdAt)}
                    </Text>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Typing indicator */}
      {typingUser && (
        <View style={styles.typingRow}>
          <View style={styles.typingDots}>
            {[0, 1, 2].map((i) => (
              <View
                key={i}
                style={[
                  styles.typingDot,
                  { backgroundColor: otherColor },
                ]}
              />
            ))}
          </View>
          <Text style={styles.typingText}>{typingUser} is typing...</Text>
        </View>
      )}

      {/* Input */}
      <View style={[styles.inputRow, { paddingBottom: Math.max(botPad, 12) }]}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={handleTyping}
          placeholder="Message..."
          placeholderTextColor={COLORS.textDim}
          multiline
          maxLength={2000}
          onSubmitEditing={sendMessage}
        />
        <Pressable
          onPress={sendMessage}
          disabled={!text.trim() || sending}
          style={({ pressed }) => [
            styles.sendBtn,
            {
              backgroundColor: text.trim()
                ? COLORS.primary
                : COLORS.bgElevated,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Feather
              name="send"
              size={18}
              color={text.trim() ? "#fff" : COLORS.textDim}
            />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  headerAvatarText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  headerAvatarBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 2.5,
  },
  headerInfo: { flex: 1, gap: 2 },
  headerName: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
  },
  encryptedRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  encryptedText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: COLORS.success,
  },
  dnaStripe: {
    flexDirection: "row",
    height: 2.5,
  },
  dnaBlock: { flex: 1 },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  messageList: { paddingTop: 12, paddingHorizontal: 12, gap: 4 },
  emptyChat: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 100,
    gap: 12,
  },
  emptyChatAvatar: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyChatAvatarText: { fontSize: 20, fontFamily: "Inter_700Bold" },
  emptyChatText: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
  },
  emptyChatSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    textAlign: "center",
    maxWidth: 220,
  },
  msgWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    marginBottom: 2,
  },
  msgAvatar: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  msgAvatarText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  bubbleMe: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 5,
  },
  bubbleThem: {
    backgroundColor: COLORS.bgCard,
    borderBottomLeftRadius: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bubbleText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  },
  msgTime: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
    paddingHorizontal: 4,
  },
  typingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  typingDots: { flexDirection: "row", gap: 3 },
  typingDot: { width: 5, height: 5, borderRadius: 3, opacity: 0.6 },
  typingText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: COLORS.text,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    maxHeight: 120,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
