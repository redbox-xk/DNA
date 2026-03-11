import { Router, Request } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { ilike, ne, eq, count } from "drizzle-orm";
import { authMiddleware } from "../lib/auth.js";
import { getOnlineCount, getOnlineUserIds } from "../lib/websocket.js";

const router = Router();
router.use(authMiddleware as any);

// GET /api/users
router.get("/", async (req: any, res) => {
  const q = (req.query.q as string) ?? "";
  try {
    const users = await db
      .select({
        id: usersTable.id,
        username: usersTable.username,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .where(
        q
          ? ilike(usersTable.username, `%${q}%`)
          : ne(usersTable.id, req.user.userId)
      )
      .limit(30);

    res.json({
      users: users
        .filter((u) => u.id !== req.user.userId)
        .map((u) => ({
          id: u.id,
          username: u.username,
          createdAt: u.createdAt.toISOString(),
        })),
    });
  } catch (err) {
    console.error("Users error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/users/me
router.get("/me", async (req: any, res) => {
  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.user.userId))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({
      id: user.id,
      username: user.username,
      createdAt: user.createdAt.toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/users/online
router.get("/online", async (req: any, res) => {
  try {
    const [{ total }] = await db
      .select({ total: count() })
      .from(usersTable);

    res.json({
      online: getOnlineCount(),
      total: Number(total),
    });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
