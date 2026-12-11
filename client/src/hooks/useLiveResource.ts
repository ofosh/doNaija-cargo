import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { connectSocket } from "../lib/socket";

/**
 * The Firestore `onSnapshot` replacement: fetch a REST resource, then refetch
 * whenever the server emits one of `events` for this user (and after a
 * socket reconnect, in case anything was missed while offline).
 *
 * @param path API path, or null to stay idle.
 */
export function useLiveResource<T>(path: string | null, events: string[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [error, setError] = useState<unknown>(null);
  const latestPath = useRef(path);
  latestPath.current = path;

  const refetch = useCallback(async () => {
    const requested = latestPath.current;
    if (!requested) return;
    try {
      const result = await api<T>(requested);
      // Ignore a slow response for a path we've since moved away from.
      if (latestPath.current === requested) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (latestPath.current === requested) setError(err);
    } finally {
      if (latestPath.current === requested) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!path) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    void refetch();
  }, [path, refetch]);

  const eventsKey = events.join("|");
  useEffect(() => {
    if (!path) return;
    const socket = connectSocket();
    const names = eventsKey.split("|");
    const handler = () => void refetch();
    names.forEach((name) => socket.on(name, handler));
    socket.on("connect", handler);
    return () => {
      names.forEach((name) => socket.off(name, handler));
      socket.off("connect", handler);
    };
  }, [path, eventsKey, refetch]);

  return { data, loading, error, refetch };
}
