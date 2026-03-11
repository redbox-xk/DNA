import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type BurnTimer = 30 | 60 | 300 | 3600 | 86400 | -1;

export interface Message {
  id: string;
  text: string;
  isOutgoing: boolean;
  timestamp: number;
  expiresAt: number | null;
}

export interface Channel {
  id: string;
  name: string;
  burnTimer: BurnTimer;
  createdAt: number;
  messages: Message[];
}

interface AppState {
  isLocked: boolean;
  pin: string;
  channels: Channel[];
  totalMessagesDestroyed: number;
  totalChannelsCreated: number;
}

interface AppContextType extends AppState {
  unlock: (pin: string) => boolean;
  lock: () => void;
  changePin: (oldPin: string, newPin: string) => boolean;
  createChannel: (name: string, burnTimer: BurnTimer) => Channel;
  deleteChannel: (id: string) => void;
  sendMessage: (channelId: string, text: string) => void;
  burnAllMessages: (channelId: string) => void;
  wipeAll: () => void;
  getChannel: (id: string) => Channel | undefined;
}

const DEFAULT_PIN = "1234";
const STORAGE_KEY = "cryptid_data";

const AppContext = createContext<AppContextType | null>(null);

function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>({
    isLocked: true,
    pin: DEFAULT_PIN,
    channels: [],
    totalMessagesDestroyed: 0,
    totalChannelsCreated: 0,
  });

  useEffect(() => {
    loadData();
  }, []);

  // Burn expired messages every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setState((prev) => {
        let destroyed = 0;
        const channels = prev.channels.map((ch) => {
          const before = ch.messages.length;
          const messages = ch.messages.filter(
            (m) => m.expiresAt === null || m.expiresAt > now
          );
          destroyed += before - messages.length;
          return { ...ch, messages };
        });
        if (destroyed === 0) return prev;
        const next = {
          ...prev,
          channels,
          totalMessagesDestroyed: prev.totalMessagesDestroyed + destroyed,
        };
        saveData(next);
        return next;
      });
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  async function loadData() {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        setState((prev) => ({
          ...prev,
          pin: saved.pin ?? DEFAULT_PIN,
          channels: saved.channels ?? [],
          totalMessagesDestroyed: saved.totalMessagesDestroyed ?? 0,
          totalChannelsCreated: saved.totalChannelsCreated ?? 0,
        }));
      }
    } catch (e) {
      console.error("Failed to load data", e);
    }
  }

  async function saveData(s: AppState) {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          pin: s.pin,
          channels: s.channels,
          totalMessagesDestroyed: s.totalMessagesDestroyed,
          totalChannelsCreated: s.totalChannelsCreated,
        })
      );
    } catch (e) {
      console.error("Failed to save data", e);
    }
  }

  const unlock = useCallback(
    (pin: string): boolean => {
      if (pin === state.pin) {
        setState((prev) => ({ ...prev, isLocked: false }));
        return true;
      }
      return false;
    },
    [state.pin]
  );

  const lock = useCallback(() => {
    setState((prev) => ({ ...prev, isLocked: true }));
  }, []);

  const changePin = useCallback(
    (oldPin: string, newPin: string): boolean => {
      if (oldPin !== state.pin) return false;
      setState((prev) => {
        const next = { ...prev, pin: newPin };
        saveData(next);
        return next;
      });
      return true;
    },
    [state.pin]
  );

  const createChannel = useCallback(
    (name: string, burnTimer: BurnTimer): Channel => {
      const channel: Channel = {
        id: generateId(),
        name,
        burnTimer,
        createdAt: Date.now(),
        messages: [],
      };
      setState((prev) => {
        const next = {
          ...prev,
          channels: [...prev.channels, channel],
          totalChannelsCreated: prev.totalChannelsCreated + 1,
        };
        saveData(next);
        return next;
      });
      return channel;
    },
    []
  );

  const deleteChannel = useCallback((id: string) => {
    setState((prev) => {
      const next = {
        ...prev,
        channels: prev.channels.filter((c) => c.id !== id),
      };
      saveData(next);
      return next;
    });
  }, []);

  const sendMessage = useCallback(
    (channelId: string, text: string) => {
      setState((prev) => {
        const channels = prev.channels.map((ch) => {
          if (ch.id !== channelId) return ch;
          const now = Date.now();
          const expiresAt =
            ch.burnTimer === -1 ? null : now + ch.burnTimer * 1000;
          const msg: Message = {
            id: generateId(),
            text,
            isOutgoing: true,
            timestamp: now,
            expiresAt,
          };
          return { ...ch, messages: [...ch.messages, msg] };
        });
        const next = { ...prev, channels };
        saveData(next);
        return next;
      });
    },
    []
  );

  const burnAllMessages = useCallback((channelId: string) => {
    setState((prev) => {
      let destroyed = 0;
      const channels = prev.channels.map((ch) => {
        if (ch.id !== channelId) return ch;
        destroyed = ch.messages.length;
        return { ...ch, messages: [] };
      });
      const next = {
        ...prev,
        channels,
        totalMessagesDestroyed: prev.totalMessagesDestroyed + destroyed,
      };
      saveData(next);
      return next;
    });
  }, []);

  const wipeAll = useCallback(() => {
    const next: AppState = {
      isLocked: true,
      pin: DEFAULT_PIN,
      channels: [],
      totalMessagesDestroyed: 0,
      totalChannelsCreated: 0,
    };
    setState(next);
    AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  const getChannel = useCallback(
    (id: string) => {
      return state.channels.find((c) => c.id === id);
    },
    [state.channels]
  );

  return (
    <AppContext.Provider
      value={{
        ...state,
        unlock,
        lock,
        changePin,
        createChannel,
        deleteChannel,
        sendMessage,
        burnAllMessages,
        wipeAll,
        getChannel,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
