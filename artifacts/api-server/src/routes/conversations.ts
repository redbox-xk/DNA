import { Router } from "express";
import { db } from "@workspace/db";
import {
  conversationsTable,
  messagesTable,
  usersTable,
  chatRequestsTable,
} from "@workspace/db/schema";
import { eq, or, and, desc, lt, sql } from "drizzle-orm";
import { authMiddleware } from "../lib/auth.js";
import { broadcastToUser } from "../lib/websocket.js";

const router = Router();
router.use(authMiddleware as any);

// GET /api/conversations
router.get("/", async (req: any, res) => {
  const userId = req.user.userId;
  try {
    const convos = await db
      .select()
      .from(conversationsTable)
      .where(
        or(
          eq(conversationsTable.user1Id, userId),
          eq(conversationsTable.user2Id, userId)
        )
      )
      .orderBy(desc(conversationsTable.createdAt));

    const result = await Promise.all(
      convos.map(async (conv) => {
        const otherId =
          conv.user1Id === userId ? conv.user2Id : conv.user1Id;

        const [otherUser] = await db
          .select()
          .from(usersTable)
          .where(eq(usersTable.id, otherId))
          .limit(1);

        const [lastMsg] = await db
          .select()
          .from(messagesTable)
          .where(eq(messagesTable.conversationId, conv.id))
          .orderBy(desc(messagesTable.createdAt))
          .limit(1);

        const [unreadRow] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(messagesTable)
          .where(
            and(
              eq(messagesTable.conversationId, conv.id),
              eq(messagesTable.readAt, sql`null`)
            )
          );

        return {
          id: conv.id,
          otherUser: {
            id: otherUser.id,
            username: otherUser.username,
            createdAt: otherUser.createdAt.toISOString(),
          },
          lastMessage: lastMsg?.content ?? null,
          lastMessageAt: lastMsg?.createdAt.toISOString() ?? null,
          unreadCount: 0,
        };
      })
    );

    res.json({ conversations: result });
  } catch (err) {
    console.error("Get conversations error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/conversations/:id/messages
router.get("/:id/messages", async (req: any, res) => {
  const userId = req.user.userId;
  const convId = parseInt(req.params.id);
  const before = req.query.before ? parseInt(req.query.before as string) : undefined;

  try {
    const [conv] = await db
      .select()
      .from(conversationsTable)
      .where(
        and(
          eq(conversationsTable.id, convId),
          or(
            eq(conversationsTable.user1Id, userId),
            eq(conversationsTable.user2Id, userId)
          )
        )
      )
      .limit(1);

    if (!conv) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const msgs = await db
      .select({
        id: messagesTable.id,
        conversationId: messagesTable.conversationId,
        senderId: messagesTable.senderId,
        senderUsername: usersTable.username,
        content: messagesTable.content,
        createdAt: messagesTable.createdAt,
      })
      .from(messagesTable)
      .leftJoin(usersTable, eq(messagesTable.senderId, usersTable.id))
      .where(
        before
          ? and(
              eq(messagesTable.conversationId, convId),
              lt(messagesTable.id, before)
            )
          : eq(messagesTable.conversationId, convId)
      )
      .orderBy(desc(messagesTable.createdAt))
      .limit(50);

    res.json({
      messages: msgs.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        senderId: m.senderId,
        senderUsername: m.senderUsername ?? "",
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Get messages error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/conversations/:id/messages
router.post("/:id/messages", async (req: any, res) => {
  const userId = req.user.userId;
  const convId = parseInt(req.params.id);
  const { content } = req.body ?? {};

  if (!content?.trim()) {
    res.status(400).json({ error: "Content required" });
    return;
  }

  try {
    const [conv] = await db
      .select()
      .from(conversationsTable)
      .where(
        and(
          eq(conversationsTable.id, convId),
          or(
            eq(conversationsTable.user1Id, userId),
            eq(conversationsTable.user2Id, userId)
          )
        )
      )
      .limit(1);

    if (!conv) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const [sender] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    const [msg] = await db
      .insert(messagesTable)
      .values({
        conversationId: convId,
        senderId: userId,
        content: content.trim(),
      })
      .returning();

    const payload = {
      id: msg.id,
      conversationId: msg.conversationId,
      senderId: msg.senderId,
      senderUsername: sender?.username ?? "",
      content: msg.content,
      createdAt: msg.createdAt.toISOString(),
    };

    // Real-time delivery to both users
    const otherId =
      conv.user1Id === userId ? conv.user2Id : conv.user1Id;
    broadcastToUser(otherId, { type: "new_message", message: payload });
    broadcastToUser(userId, { type: "new_message", message: payload });

    res.status(201).json(payload);
  } catch (err) {
    console.error("Send message error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
