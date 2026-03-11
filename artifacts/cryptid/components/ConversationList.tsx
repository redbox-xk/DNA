import React, { useRef, useState } from "react";
import {
  Animated,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useApp, Channel, BurnTimer } from "@/context/AppContext";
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

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  return `${day}d`;
}

interface Props {
  bottomPad: number;
}

export default function ConversationList({ bottomPad }: Props) {
  const { channels, deleteChannel } = useApp();

  if (channels.length === 0) {
    return <EmptyState />;
  }

  return (
    <FlatList
      data={[...channels].reverse()}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingBottom: bottomPad + 20 }}
      showsVerticalScrollIndicator={false}
      renderItem={({ item }) => (
        <ChannelRow channel={item} onDelete={() => deleteChannel(item.id)} />
      )}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
    />
  );
}

function ChannelRow({
  channel,
  onDelete,
}: {
  channel: Channel;
  onDelete: () => void;
}) {
  const lastMsg = channel.messages[channel.messages.length - 1];
  const burnColor = getBurnColor(channel.burnTimer);
  const burnLabel = getBurnLabel(channel.burnTimer);
  const [showDelete, setShowDelete] = useState(false);

  function handleLongPress() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowDelete(true);
  }

  function handlePress() {
    if (showDelete) {
      setShowDelete(false);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/chat/[id]", params: { id: channel.id } });
  }

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={handleLongPress}
      style={({ pressed }) => [
        styles.row,
        { opacity: pressed && !showDelete ? 0.75 : 1 },
      ]}
    >
      {/* Avatar */}
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{getInitials(channel.name)}</Text>
        <View style={[styles.burnBadge, { borderColor: COLORS.bg }]}>
          <Text style={[styles.burnBadgeText, { color: burnColor }]}>
            {burnLabel}
          </Text>
        </View>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.channelName} numberOfLines={1}>
            {channel.name}
          </Text>
          <Text style={styles.timeText}>
            {lastMsg ? timeAgo(lastMsg.timestamp) : timeAgo(channel.createdAt)}
          </Text>
        </View>
        <View style={styles.bottomRow}>
          <View style={styles.encryptedTag}>
            <Feather name="lock" size={9} color={COLORS.green} />
            <Text style={styles.encryptedText}>encrypted</Text>
          </View>
          {lastMsg ? (
            <Text style={styles.previewText} numberOfLines={1}>
              {lastMsg.isOutgoing ? "You: " : ""}
              {lastMsg.text}
            </Text>
          ) : (
            <Text style={styles.previewTextDim}>No messages yet</Text>
          )}
        </View>
      </View>

      {/* Delete overlay */}
      {showDelete && (
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            onDelete();
          }}
          style={styles.deleteBtn}
        >
          <Feather name="trash-2" size={16} color={COLORS.text} />
        </Pressable>
      )}
    </Pressable>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Feather name="message-square" size={28} color={COLORS.textDim} />
      </View>
      <Text style={styles.emptyTitle}>No encrypted channels</Text>
      <Text style={styles.emptySubtitle}>
        Tap the + button to create your first secure channel
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  separator: {
    height: 1,
    backgroundColor: COLORS.borderDim,
    marginLeft: 76,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.cyan,
  },
  burnBadge: {
    position: "absolute",
    bottom: -4,
    right: -4,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  burnBadgeText: {
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
  },
  content: {
    flex: 1,
    gap: 4,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  channelName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
    flex: 1,
    marginRight: 8,
  },
  timeText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  encryptedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: COLORS.green + "15",
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  encryptedText: {
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.green,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  previewText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    flex: 1,
  },
  previewTextDim: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: COLORS.textDim,
    fontStyle: "italic",
    flex: 1,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    gap: 12,
    paddingTop: 80,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: COLORS.text,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
});
