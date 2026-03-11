import { Router } from "express";
import { db } from "@workspace/db";
import {
  chatRequestsTable,
  usersTable,
  conversationsTable,
} from "@workspace/db/schema";
import { eq, and, or } from "drizzle-orm";
import { authMiddleware } from "../lib/auth.js";
import { broadcastToUser } from "../lib/websocket.js";

const router = Router();
router.use(authMiddleware as any);

// GET /api/requests
router.get("/", async (req: any, res) => {
  const userId = req.user.userId;
  try {
    const all = await db
      .select({
        id: chatRequestsTable.id,
        fromUserId: chatRequestsTable.fromUserId,
        toUserId: chatRequestsTable.toUserId,
        status: chatRequestsTable.status,
        createdAt: chatRequestsTable.createdAt,
        fromUsername: usersTable.username,
      })
      .from(chatRequestsTable)
      .leftJoin(usersTable, eq(chatRequestsTable.fromUserId, usersTable.id))
      .where(
        or(
          eq(chatRequestsTable.toUserId, userId),
          eq(chatRequestsTable.fromUserId, userId)
        )
      );

    // Get to usernames for outgoing
    const toUserIds = all
      .filter((r) => r.fromUserId === userId)
      .map((r) => r.toUserId);
    const toUsers =
      toUserIds.length > 0
        ? await db
            .select({ id: usersTable.id, username: usersTable.username })
            .from(usersTable)
        : [];

    const toUserMap = new Map(toUsers.map((u) => [u.id, u.username]));

    const format = (r: (typeof all)[0]) => ({
      id: r.id,
      fromUserId: r.fromUserId,
      toUserId: r.toUserId,
      status: r.status,
      fromUsername: r.fromUsername ?? "",
      toUsername: toUserMap.get(r.toUserId) ?? "",
      createdAt: r.createdAt.toISOString(),
    });

    const incoming = all
      .filter((r) => r.toUserId === userId && r.status === "pending")
      .map(format);

    const outgoing = all
      .filter((r) => r.fromUserId === userId)
      .map(format);

    res.json({ incoming, outgoing });
  } catch (err) {
    console.error("Get requests error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/requests
router.post("/", async (req: any, res) => {
  const fromUserId = req.user.userId;
  const { toUserId } = req.body ?? {};

  if (!toUserId || toUserId === fromUserId) {
    res.status(400).json({ error: "Invalid target user" });
    return;
  }

  try {
    // Check if already connected or pending
    const existing = await db
      .select()
      .from(chatRequestsTable)
      .where(
        or(
          and(
            eq(chatRequestsTable.fromUserId, fromUserId),
            eq(chatRequestsTable.toUserId, toUserId)
          ),
          and(
            eq(chatRequestsTable.fromUserId, toUserId),
            eq(chatRequestsTable.toUserId, fromUserId)
          )
        )
      )
      .limit(1);

    if (existing.length > 0) {
      if (existing[0].status === "accepted") {
        res.status(400).json({ error: "Already connected" });
      } else if (existing[0].status === "pending") {
        res.status(400).json({ error: "Request already sent" });
      } else {
        // declined - allow resending
        await db
          .update(chatRequestsTable)
          .set({ status: "pending", updatedAt: new Date() })
          .where(eq(chatRequestsTable.id, existing[0].id));
        res.status(201).json({ message: "Request resent" });
      }
      return;
    }

    const [fromUser] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, fromUserId))
      .limit(1);

    const [toUser] = await db
      .select({ id: usersTable.id, username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, toUserId))
      .limit(1);

    if (!toUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const [request] = await db
      .insert(chatRequestsTable)
      .values({ fromUserId, toUserId })
      .returning();

    const payload = {
      id: request.id,
      fromUserId,
      toUserId,
      status: request.status,
      fromUsername: fromUser?.username ?? "",
      toUsername: toUser.username,
      createdAt: request.createdAt.toISOString(),
    };

    // Notify recipient via WebSocket
    broadcastToUser(toUserId, {
      type: "chat_request",
      request: payload,
    });

    res.status(201).json(payload);
  } catch (err) {
    console.error("Send request error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PUT /api/requests/:id
router.put("/:id", async (req: any, res) => {
  const userId = req.user.userId;
  const requestId = parseInt(req.params.id);
  const { action } = req.body ?? {};

  if (!["accept", "decline"].includes(action)) {
    res.status(400).json({ error: "Action must be accept or decline" });
    return;
  }

  try {
    const [request] = await db
      .select()
      .from(chatRequestsTable)
      .where(
        and(
          eq(chatRequestsTable.id, requestId),
          eq(chatRequestsTable.toUserId, userId)
        )
      )
      .limit(1);

    if (!request) {
      res.status(404).json({ error: "Request not found" });
      return;
    }

    const newStatus = action === "accept" ? "accepted" : "declined";

    const [updated] = await db
      .update(chatRequestsTable)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(eq(chatRequestsTable.id, requestId))
      .returning();

    // If accepted, create conversation
    let conversationId: number | undefined;
    if (newStatus === "accepted") {
      const [conv] = await db
        .insert(conversationsTable)
        .values({
          user1Id: request.fromUserId,
          user2Id: userId,
        })
        .returning();
      conversationId = conv.id;
    }

    const [fromUser] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, request.fromUserId))
      .limit(1);

    const [toUser] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    const payload = {
      id: updated.id,
      fromUserId: updated.fromUserId,
      toUserId: updated.toUserId,
      status: updated.status,
      fromUsername: fromUser?.username ?? "",
      toUsername: toUser?.username ?? "",
      createdAt: updated.createdAt.toISOString(),
    };

    // Notify the requester
    broadcastToUser(request.fromUserId, {
      type: "request_response",
      request: payload,
      conversationId,
    });

    res.json(payload);
  } catch (err) {
    console.error("Respond request error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
