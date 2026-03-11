import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";
import { useAuth } from "./AuthContext";

type SocketEvent =
  | { type: "new_message"; message: any }
  | { type: "chat_request"; request: any }
  | { type: "request_response"; request: any; conversationId?: number }
  | { type: "presence"; onlineCount: number; onlineUserIds: number[] }
  | { type: "typing"; conversationId: number; fromUserId: number; fromUsername: string }
  | { type: "connected"; userId: number };

type EventHandler = (event: SocketEvent) => void;

interface SocketContextType {
  onlineCount: number;
  onlineUserIds: number[];
  isConnected: boolean;
  on: (id: string, handler: EventHandler) => void;
  off: (id: string) => void;
  send: (data: object) => void;
}

const SocketContext = createContext<SocketContextType | null>(null);

function getWsUrl(token: string): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain && Platform.OS === "web") {
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    return `${protocol}://${window.location.host}/api/ws?token=${token}`;
  }
  if (domain) {
    return `wss://${domain}/api/ws?token=${token}`;
  }
  return `ws://localhost:8080/api/ws?token=${token}`;
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const wsRef = useRef<WebSocket | null>(null);
  const handlers = useRef<Map<string, EventHandler>>(new Map());
  const [isConnected, setIsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [onlineUserIds, setOnlineUserIds] = useState<number[]>([]);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(() => {
    if (!token) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      const url = getWsUrl(token);
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      };

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data) as SocketEvent;
          if (data.type === "presence") {
            setOnlineCount((data as any).onlineCount);
            setOnlineUserIds((data as any).onlineUserIds);
          }
          handlers.current.forEach((handler) => handler(data));
        } catch {}
      };

      ws.onclose = () => {
        setIsConnected(false);
        wsRef.current = null;
        // Reconnect after 3 seconds
        reconnectTimer.current = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {}
  }, [token]);

  useEffect(() => {
    if (token) {
      connect();
    }
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [token, connect]);

  const on = useCallback((id: string, handler: EventHandler) => {
    handlers.current.set(id, handler);
  }, []);

  const off = useCallback((id: string) => {
    handlers.current.delete(id);
  }, []);

  const send = useCallback((data: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  return (
    <SocketContext.Provider
      value={{ onlineCount, onlineUserIds, isConnected, on, off, send }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be inside SocketProvider");
  return ctx;
}
