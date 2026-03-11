import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage, Server } from "http";
import { verifyToken, JwtPayload } from "./auth.js";

interface ExtendedWS extends WebSocket {
  userId?: number;
  username?: string;
  isAlive: boolean;
}

const wss = new WebSocketServer({ noServer: true });

// userId -> Set of WebSocket connections (multiple tabs)
const connections = new Map<number, Set<ExtendedWS>>();

export function getOnlineCount(): number {
  return connections.size;
}

export function getOnlineUserIds(): number[] {
  return Array.from(connections.keys());
}

export function broadcastToUser(userId: number, data: object) {
  const sockets = connections.get(userId);
  if (!sockets) return;
  const msg = JSON.stringify(data);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}

export function broadcastToUsers(userIds: number[], data: object) {
  for (const uid of userIds) {
    broadcastToUser(uid, data);
  }
}

export function setupWebSocket(server: Server) {
  server.on("upgrade", (request, socket, head) => {
    // Only handle /ws path
    if (request.url?.split("?")[0] !== "/api/ws") {
      socket.destroy();
      return;
    }

    // Authenticate via token in query string
    const url = new URL(request.url, "http://localhost");
    const token = url.searchParams.get("token");

    if (!token) {
      socket.destroy();
      return;
    }

    let payload: JwtPayload;
    try {
      payload = verifyToken(token);
    } catch {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      const extWs = ws as ExtendedWS;
      extWs.userId = payload.userId;
      extWs.username = payload.username;
      extWs.isAlive = true;
      wss.emit("connection", extWs, request);
    });
  });

  wss.on("connection", (ws: ExtendedWS) => {
    const userId = ws.userId!;

    if (!connections.has(userId)) {
      connections.set(userId, new Set());
    }
    connections.get(userId)!.add(ws);

    // Notify others this user is online
    broadcastPresence();

    ws.on("pong", () => {
      ws.isAlive = true;
    });

    ws.on("message", (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        // Handle typing indicators
        if (data.type === "typing" && data.conversationId && data.toUserId) {
          broadcastToUser(data.toUserId, {
            type: "typing",
            conversationId: data.conversationId,
            fromUserId: userId,
            fromUsername: ws.username,
          });
        }
      } catch {}
    });

    ws.on("close", () => {
      const set = connections.get(userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          connections.delete(userId);
        }
      }
      broadcastPresence();
    });

    ws.on("error", () => {
      ws.terminate();
    });

    // Send initial welcome
    ws.send(JSON.stringify({ type: "connected", userId }));
  });

  // Heartbeat to detect dead connections
  setInterval(() => {
    wss.clients.forEach((ws) => {
      const extWs = ws as ExtendedWS;
      if (!extWs.isAlive) {
        extWs.terminate();
        return;
      }
      extWs.isAlive = false;
      extWs.ping();
    });
  }, 30000);
}

function broadcastPresence() {
  const count = connections.size;
  const online = Array.from(connections.keys());
  const data = { type: "presence", onlineCount: count, onlineUserIds: online };
  for (const sockets of connections.values()) {
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
      }
    }
  }
}
