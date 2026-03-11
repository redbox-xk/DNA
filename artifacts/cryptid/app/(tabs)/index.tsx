import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { useSocket } from "@/context/SocketContext";
import { COLORS, DNA } from "@/constants/colors";

interface Conversation {
  id: number;
  otherUser: { id: number; username: string; createdAt: string };
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

function getDNAColor(id: number): string {
  const keys = Object.values(DNA);
  return keys[id % keys.length];
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  return `${Math.floor(hr / 24)}d`;
}

function getInitials(name: string): string {
  return name.slice(0, 2).toUpperCase();
}

export default function ChatsScreen() {
  const { token, user, logout } = useAuth();
  const { onlineCount, on, off } = useSocket();
  const insets = useSafeAreaInsets();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 84 : 80;

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setConversations(data.conversations ?? []);
    } catch {}
    setLoading(false);
    setRefreshing(false);
  }, [token]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    const id = "chats-screen";
    on(id, (event) => {
      if (event.type === "new_message" || event.type === "request_response") {
        fetchConversations();
      }
    });
    return () => off(id);
  }, [on, off, fetchConversations]);

  function onRefresh() {
    setRefreshing(true);
    fetchConversations();
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View>
            <Text style={styles.headerTitle}>DNA</Text>
            <Text style={styles.headerSub}>
              Decentralized Network Access
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <View style={styles.onlineBadge}>
            <View style={styles.onlineDot} />
            <Text style={styles.onlineText}>{onlineCount} online</Text>
          </View>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              logout();
            }}
            style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="log-out" size={18} color={COLORS.textSecondary} />
          </Pressable>
        </View>
      </View>

      {/* DNA stripe accent */}
      <View style={styles.dnaStripe}>
        {Object.values(DNA).map((color, i) => (
          <View key={i} style={[styles.dnaBlock, { backgroundColor: color }]} />
        ))}
      </View>

      {/* User pill */}
      <View style={styles.userPill}>
        <View style={[styles.userAvatar, { backgroundColor: getDNAColor(user?.id ?? 0) + "20" }]}>
          <Text style={[styles.userAvatarText, { color: getDNAColor(user?.id ?? 0) }]}>
            {getInitials(user?.username ?? "?")}
          </Text>
        </View>
        <Text style={styles.userPillText}>@{user?.username}</Text>
        <Feather name="shield" size={12} color={COLORS.success} style={{ marginLeft: "auto" }} />
        <Text style={styles.encryptedText}>E2E encrypted</Text>
      </View>

      {/* Conversations */}
      <FlatList
        data={conversations}
        keyExtractor={(c) => c.id.toString()}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
        contentContainerStyle={{ paddingBottom: botPad, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          loading ? null : (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Feather name="message-circle" size={24} color={COLORS.textDim} />
              </View>
              <Text style={styles.emptyTitle}>No conversations yet</Text>
              <Text style={styles.emptySub}>
                Go to People to find users and send chat requests
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => (
          <ConversationItem
            conv={item}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push({ pathname: "/chat/[id]", params: { id: item.id } });
            }}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
      />
    </View>
  );
}

function ConversationItem({
  conv,
  onPress,
}: {
  conv: Conversation;
  onPress: () => void;
}) {
  const color = getDNAColor(conv.otherUser.id);
  const initials = getInitials(conv.otherUser.username);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.convItem, { opacity: pressed ? 0.75 : 1 }]}
    >
      <View style={[styles.convAvatar, { backgroundColor: color + "18" }]}>
        <Text style={[styles.convAvatarText, { color }]}>{initials}</Text>
        <View style={[styles.convAvatarBar, { backgroundColor: color }]} />
      </View>

      <View style={styles.convContent}>
        <View style={styles.convTop}>
          <Text style={styles.convName}>{conv.otherUser.username}</Text>
          {conv.lastMessageAt && (
            <Text style={styles.convTime}>{timeAgo(conv.lastMessageAt)}</Text>
          )}
        </View>
        <Text style={styles.convPreview} numberOfLines={1}>
          {conv.lastMessage ?? "No messages yet"}
        </Text>
      </View>

      <Feather name="chevron-right" size={16} color={COLORS.textDim} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  headerLeft: { gap: 2 },
  headerTitle: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: COLORS.text,
    letterSpacing: -1,
  },
  headerSub: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  onlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.success + "15",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.success + "30",
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
  },
  onlineText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.success,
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
  dnaStripe: {
    flexDirection: "row",
    height: 3,
    marginHorizontal: 20,
    borderRadius: 2,
    overflow: "hidden",
    marginBottom: 12,
  },
  dnaBlock: {
    flex: 1,
  },
  userPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  userAvatar: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatarText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  userPillText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
  },
  encryptedText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: COLORS.success,
  },
  convItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  convAvatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  convAvatarText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  convAvatarBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  convContent: { flex: 1, gap: 3 },
  convTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  convName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
  },
  convTime: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
  },
  convPreview: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
  },
  sep: { height: 1, backgroundColor: COLORS.borderLight, marginLeft: 78 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingTop: 80,
    gap: 10,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
    textAlign: "center",
  },
  emptySub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
});
