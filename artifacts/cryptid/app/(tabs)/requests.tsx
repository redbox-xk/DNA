import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { useSocket } from "@/context/SocketContext";
import { COLORS, DNA } from "@/constants/colors";

interface ChatRequest {
  id: number;
  fromUserId: number;
  toUserId: number;
  status: "pending" | "accepted" | "declined";
  fromUsername: string;
  toUsername: string;
  createdAt: string;
}

function getDNAColor(id: number): string {
  const keys = Object.values(DNA);
  return keys[id % keys.length];
}

function getInitials(name: string): string {
  return name.slice(0, 2).toUpperCase();
}

export default function RequestsScreen() {
  const { token } = useAuth();
  const { on, off } = useSocket();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 84 : 80;

  const [incoming, setIncoming] = useState<ChatRequest[]>([]);
  const [outgoing, setOutgoing] = useState<ChatRequest[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actioning, setActioning] = useState<number | null>(null);

  const fetchRequests = useCallback(async () => {
    try {
      const res = await fetch("/api/requests", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setIncoming(data.incoming ?? []);
      setOutgoing(data.outgoing ?? []);
    } catch {}
    setLoading(false);
    setRefreshing(false);
  }, [token]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    const id = "requests-screen";
    on(id, (event) => {
      if (event.type === "chat_request" || event.type === "request_response") {
        fetchRequests();
      }
    });
    return () => off(id);
  }, [on, off, fetchRequests]);

  async function respond(requestId: number, action: "accept" | "decline") {
    setActioning(requestId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await fetch(`/api/requests/${requestId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action }),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      fetchRequests();
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    setActioning(null);
  }

  function onRefresh() {
    setRefreshing(true);
    fetchRequests();
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Requests</Text>
        {incoming.length > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{incoming.length}</Text>
          </View>
        )}
      </View>

      <FlatList
        data={[...incoming, ...outgoing]}
        keyExtractor={(r) => r.id.toString()}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
        contentContainerStyle={{ paddingBottom: botPad, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          incoming.length > 0 ? (
            <Text style={styles.sectionLabel}>INCOMING ({incoming.length})</Text>
          ) : null
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={COLORS.primary} />
            </View>
          ) : (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Feather name="user-plus" size={22} color={COLORS.textDim} />
              </View>
              <Text style={styles.emptyTitle}>No pending requests</Text>
              <Text style={styles.emptySub}>
                Chat requests from other users will appear here
              </Text>
            </View>
          )
        }
        renderItem={({ item, index }) => {
          const isIncoming = item.toUserId !== item.fromUserId && incoming.some(r => r.id === item.id);
          const displayName = isIncoming ? item.fromUsername : item.toUsername;
          const color = getDNAColor(item.fromUserId);
          const initials = getInitials(displayName);

          return (
            <>
              {index === incoming.length && outgoing.length > 0 && (
                <Text style={[styles.sectionLabel, { marginTop: 16 }]}>
                  OUTGOING ({outgoing.length})
                </Text>
              )}
              <View style={styles.card}>
                <View style={[styles.avatar, { backgroundColor: color + "18" }]}>
                  <Text style={[styles.avatarText, { color }]}>{initials}</Text>
                  <View style={[styles.avatarBar, { backgroundColor: color }]} />
                </View>

                <View style={styles.cardContent}>
                  <Text style={styles.username}>{displayName}</Text>
                  <View style={styles.statusRow}>
                    <View
                      style={[
                        styles.statusDot,
                        {
                          backgroundColor:
                            item.status === "pending"
                              ? COLORS.warning
                              : item.status === "accepted"
                              ? COLORS.success
                              : COLORS.error,
                        },
                      ]}
                    />
                    <Text style={styles.statusText}>
                      {item.status === "pending"
                        ? isIncoming
                          ? "Wants to chat"
                          : "Pending"
                        : item.status === "accepted"
                        ? "Connected"
                        : "Declined"}
                    </Text>
                  </View>
                </View>

                {isIncoming && item.status === "pending" && (
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => respond(item.id, "accept")}
                      disabled={actioning === item.id}
                      style={({ pressed }) => [
                        styles.acceptBtn,
                        { opacity: pressed || actioning === item.id ? 0.7 : 1 },
                      ]}
                    >
                      {actioning === item.id ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <Feather name="check" size={14} color="#fff" />
                          <Text style={styles.acceptBtnText}>Accept</Text>
                        </>
                      )}
                    </Pressable>
                    <Pressable
                      onPress={() => respond(item.id, "decline")}
                      disabled={actioning === item.id}
                      style={({ pressed }) => [
                        styles.declineBtn,
                        { opacity: pressed ? 0.7 : 1 },
                      ]}
                    >
                      <Feather name="x" size={14} color={COLORS.error} />
                    </Pressable>
                  </View>
                )}
              </View>
            </>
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
    gap: 10,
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
  badge: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    minWidth: 24,
    alignItems: "center",
  },
  badgeText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.textDim,
    letterSpacing: 1.2,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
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
  cardContent: { flex: 1, gap: 4 },
  username: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
  },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
  },
  actions: { flexDirection: "row", gap: 6, alignItems: "center" },
  acceptBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.success,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  acceptBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  declineBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.error + "15",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.error + "30",
  },
  sep: { height: 1, backgroundColor: COLORS.borderLight, marginLeft: 78 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80 },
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
