import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { api } from "../lib/api";
import { connectSocket } from "../lib/socket";
import type { ChatMessageDoc } from "../lib/types";

export type ChatMessage = { id: string; from: "me" | "rider"; text: string; time: string };

type ChatContextValue = {
  messages: ChatMessage[];
  unreadCount: number;
  rideId: string | null;
  openThread: (rideId: string | null) => void;
  sendMessage: (text: string) => Promise<void>;
  markRead: () => void;
};

const ChatContext = createContext<ChatContextValue | undefined>(undefined);

function formatTime(iso: string | null): string {
  const date = iso ? new Date(iso) : new Date();
  return date.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
}

/**
 * Live chat for a ride, persisted in MongoDB and pushed over Socket.IO.
 *
 * Nothing auto-replies: there is no driver app yet, and a fake "rider"
 * answering would be worse than visible silence. The thread is real and
 * ready for a driver client to write into.
 */
export function ChatProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [rideId, setRideId] = useState<string | null>(null);
  const [docs, setDocs] = useState<ChatMessageDoc[]>([]);
  const [lastReadAt, setLastReadAt] = useState<number>(() => Date.now());

  const openThread = useCallback((next: string | null) => setRideId(next), []);

  useEffect(() => {
    setDocs([]);
    if (!user || !rideId) return;
    let cancelled = false;
    const load = () =>
      api<{ messages: ChatMessageDoc[] }>(`/rides/${rideId}/messages`)
        .then((r) => !cancelled && setDocs(r.messages))
        .catch((error) => console.warn("[chat] load failed:", error));
    void load();

    const socket = connectSocket();
    const join = () => socket.emit("ride:join", rideId);
    join();
    const onMessage = ({ message }: { message: ChatMessageDoc }) => {
      if (message.ride !== rideId) return;
      setDocs((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
    };
    const onConnect = () => {
      join();
      void load();
    };
    socket.on("message", onMessage);
    socket.on("connect", onConnect);
    return () => {
      cancelled = true;
      socket.off("message", onMessage);
      socket.off("connect", onConnect);
    };
  }, [user, rideId]);

  const messages = useMemo<ChatMessage[]>(
    () =>
      docs.map((d) => ({
        id: d.id,
        // Anything not written by this user is the other party.
        from: d.sender === user?.id ? "me" : "rider",
        text: d.text,
        time: formatTime(d.createdAt),
      })),
    [docs, user?.id],
  );

  const unreadCount = docs.filter((d) => d.sender !== user?.id && new Date(d.createdAt).getTime() > lastReadAt).length;

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || !rideId) return;
      const { message } = await api<{ message: ChatMessageDoc }>(`/rides/${rideId}/messages`, { body: { text: trimmed } });
      setDocs((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
    },
    [rideId],
  );

  const markRead = useCallback(() => setLastReadAt(Date.now()), []);

  const value = useMemo(
    () => ({ messages, unreadCount, rideId, openThread, sendMessage, markRead }),
    [messages, unreadCount, rideId, openThread, sendMessage, markRead],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within ChatProvider");
  return ctx;
}
