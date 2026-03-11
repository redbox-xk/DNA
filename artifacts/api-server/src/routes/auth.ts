import { Router } from "express";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { signToken } from "../lib/auth.js";

const router = Router();

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const { username, password } = req.body ?? {};
  if (!username || !password) {
    res.status(400).json({ error: "Username and password required" });
    return;
  }

  const trimmed = username.trim().toLowerCase();
  if (trimmed.length < 3 || trimmed.length > 24) {
    res.status(400).json({ error: "Username must be 3–24 characters" });
    return;
  }
  if (!/^[a-z0-9_]+$/.test(trimmed)) {
    res.status(400).json({
      error: "Username can only contain letters, numbers, and underscores",
    });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  try {
    const existing = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.username, trimmed))
      .limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: "Username already taken" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const recoveryKey = uuidv4() + "-" + uuidv4();
    const recoveryKeyHash = await bcrypt.hash(recoveryKey, 10);

    const [user] = await db
      .insert(usersTable)
      .values({ username: trimmed, passwordHash, recoveryKeyHash })
      .returning();

    const token = signToken({ userId: user.id, username: user.username });

    res.status(201).json({
      token,
      recoveryKey,
      user: {
        id: user.id,
        username: user.username,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { username, password } = req.body ?? {};
  if (!username || !password) {
    res.status(400).json({ error: "Username and password required" });
    return;
  }

  const trimmed = username.trim().toLowerCase();

  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.username, trimmed))
      .limit(1);

    if (!user) {
      res.status(401).json({ error: "Invalid username or password" });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid username or password" });
      return;
    }

    // Update last seen
    await db
      .update(usersTable)
      .set({ lastSeen: new Date() })
      .where(eq(usersTable.id, user.id));

    const token = signToken({ userId: user.id, username: user.username });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/auth/recover
router.post("/recover", async (req, res) => {
  const { username, recoveryKey, newPassword } = req.body ?? {};
  if (!username || !recoveryKey || !newPassword) {
    res.status(400).json({ error: "All fields required" });
    return;
  }
  if (newPassword.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.username, username.trim().toLowerCase()))
      .limit(1);

    if (!user) {
      res.status(401).json({ error: "Invalid recovery credentials" });
      return;
    }

    const valid = await bcrypt.compare(recoveryKey, user.recoveryKeyHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid recovery key" });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await db
      .update(usersTable)
      .set({ passwordHash, lastSeen: new Date() })
      .where(eq(usersTable.id, user.id));

    const token = signToken({ userId: user.id, username: user.username });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Recovery error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
