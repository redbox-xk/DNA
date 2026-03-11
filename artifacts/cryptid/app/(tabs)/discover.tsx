import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { useSocket } from "@/context/SocketContext";
import { COLORS, DNA } from "@/constants/colors";

interface User {
  id: number;
  username: string;
  createdAt: string;
}

function getDNAColor(id: number): string {
  const keys = Object.values(DNA);
  return keys[id % keys.length];
}

function getInitials(name: string): string {
  return name.slice(0, 2).toUpperCase();
}

export default function DiscoverScreen() {
  const { token, user: me } = useAuth();
  const { onlineCount, onlineUserIds } = useSocket();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 84 : 80;

  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState<number | null>(null);
  const [sent, setSent] = useState<Set<number>>(new Set());

  const fetchUsers = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const url = q ? `/api/users?q=${encodeURIComponent(q)}` : "/api/users";
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setUsers(data.users ?? []);
    } catch {}
    setLoading(false);
  }, [token]);

  useEffect(() => {
    fetchUsers("");
  }, [fetchUsers]);

  useEffect(() => {
    const timer = setTimeout(() => fetchUsers(query), 300);
    return () => clearTimeout(timer);
  }, [query, fetchUsers]);

  async function sendRequest(toUserId: number) {
    setSending(toUserId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ toUserId }),
      });
      if (res.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setSent((prev) => new Set(prev).add(toUserId));
      }
    } catch {}
    setSending(null);
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>People</Text>
        <View style={styles.onlineBadge}>
          <View style={styles.onlineDot} />
          <Text style={styles.onlineText}>{onlineCount} online</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <Feather name="search" size={16} color={COLORS.textDim} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by username..."
          placeholderTextColor={COLORS.textDim}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {loading && <ActivityIndicator size="small" color={COLORS.textDim} />}
        {query.length > 0 && !loading && (
          <Pressable onPress={() => setQuery("")}>
            <Feather name="x" size={16} color={COLORS.textDim} />
          </Pressable>
        )}
      </View>

      {/* User list */}
      <FlatList
        data={users}
        keyExtractor={(u) => u.id.toString()}
        contentContainerStyle={{ paddingBottom: botPad, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Feather name="users" size={22} color={COLORS.textDim} />
              </View>
              <Text style={styles.emptyTitle}>
                {query ? "No users found" : "No other users yet"}
              </Text>
              <Text style={styles.emptySub}>
                {query
                  ? `No results for "${query}"`
                  : "Be the first to invite friends to DNA"}
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const color = getDNAColor(item.id);
          const initials = getInitials(item.username);
          const isOnline = onlineUserIds.includes(item.id);
          const isSelf = item.id === me?.id;
          const hasSent = sent.has(item.id);

          return (
            <View style={styles.userItem}>
              <View style={[styles.avatar, { backgroundColor: color + "18" }]}>
                <Text style={[styles.avatarText, { color }]}>{initials}</Text>
                <View style={[styles.avatarBar, { backgroundColor: color }]} />
                {isOnline && <View style={styles.onlineIndicator} />}
              </View>

              <View style={styles.userContent}>
                <Text style={styles.username}>
                  {item.username} {isSelf ? "(you)" : ""}
                </Text>
                <Text style={styles.userStatus}>
                  {isOnline ? "🟢 online" : "offline"}
                </Text>
              </View>

              {!isSelf && (
                <Pressable
                  onPress={() => sendRequest(item.id)}
                  disabled={!!hasSent || sending === item.id}
                  style={({ pressed }) => [
                    styles.addBtn,
                    hasSent && styles.addBtnSent,
                    { opacity: pressed ? 0.75 : 1 },
                  ]}
                >
                  {sending === item.id ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : hasSent ? (
                    <>
                      <Feather name="check" size={13} color={COLORS.success} />
                      <Text style={[styles.addBtnText, { color: COLORS.success }]}>Sent</Text>
                    </>
                  ) : (
                    <>
                      <Feather name="user-plus" size={13} color={COLORS.primary} />
                      <Text style={styles.addBtnText}>Add</Text>
                    </>
                  )}
                </Pressable>
              )}
            </View>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
      />
    </View>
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
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: COLORS.text,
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
  onlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.success },
  onlineText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.success,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 20,
    marginVertical: 12,
    backgroundColor: COLORS.bgCard,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: COLORS.text,
  },
  userItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  avatarText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  avatarBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  onlineIndicator: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.success,
    borderWidth: 2,
    borderColor: COLORS.bg,
  },
  userContent: { flex: 1, gap: 3 },
  username: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
  },
  userStatus: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: COLORS.primary + "30",
  },
  addBtnSent: {
    backgroundColor: COLORS.success + "10",
    borderColor: COLORS.success + "30",
  },
  addBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.primary,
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
