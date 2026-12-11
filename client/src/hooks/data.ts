import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useLiveResource } from "./useLiveResource";
import { notificationsApi, removePaymentMethod, shopApi } from "../api";
import { connectSocket } from "../lib/socket";
import type {
  AppNotification,
  CartItem,
  Order,
  PaymentMethod,
  Product,
  Ride,
  Shipment,
  Wallet,
} from "../lib/types";

/** Only fetch once signed in. */
function useAuthedPath(path: string) {
  const { user } = useAuth();
  return user ? path : null;
}

export function useShipments() {
  const { data, loading } = useLiveResource<{ shipments: Shipment[] }>(useAuthedPath("/shipments"), ["shipments"]);
  return { shipments: data?.shipments ?? [], loading };
}

/** One of the caller's own shipments by tracking ref, with live milestones. */
export function useTrackedShipment(trackingRef: string | null) {
  const { user } = useAuth();
  const path = user && trackingRef ?`/shipments/track/${encodeURIComponent(trackingRef)}` : null;
  const { data, loading } = useLiveResource<{ shipment: Shipment | null }>(path, ["shipments"]);
  const shipment = data?.shipment ?? null;
  return { shipment, loading, notFound: !!path && !loading && data !== null && shipment === null };
}

export function useWallet() {
  const { data, loading } = useLiveResource<{ wallet: Wallet | null }>(useAuthedPath("/wallet"), ["wallet"]);
  return { wallet: data?.wallet ?? null, loading };
}

export function useRides() {
  const { data, loading } = useLiveResource<{ rides: Ride[] }>(useAuthedPath("/rides"), ["rides"]);
  return { rides: data?.rides ?? [], loading };
}

export function useOrders() {
  const { data, loading } = useLiveResource<{ orders: Order[] }>(useAuthedPath("/shop/orders"), ["orders"]);
  return { orders: data?.orders ?? [], loading };
}

export function useProducts() {
  const { data, loading } = useLiveResource<{ products: Product[] }>(useAuthedPath("/shop/products"), ["products"]);
  return { products: data?.products ?? [], loading };
}

export function useCart() {
  const { data, loading } = useLiveResource<{ items: CartItem[] }>(useAuthedPath("/shop/cart"), ["cart"]);
  const items = useMemo(() => data?.items ?? [], [data]);
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  return {
    items,
    count,
    loading,
    addToCart: (productId: string) => shopApi.addToCart(productId),
    removeFromCart: (productId: string) => shopApi.removeFromCart(productId),
  };
}

export function usePaymentMethods() {
  const { data, loading } = useLiveResource<{ methods: PaymentMethod[] }>(
    useAuthedPath("/wallet/payment-methods"),
    ["paymentMethods"],
  );
  return { methods: data?.methods ?? [], loading, removeMethod: removePaymentMethod };
}

function relativeTime(iso: string | null): string {
  if (!iso) return "just now";
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function useNotifications() {
  const { data, loading } = useLiveResource<{ notifications: AppNotification[] }>(
    useAuthedPath("/notifications"),
    ["notifications"],
  );
  const notifications = useMemo(
    () => (data?.notifications ?? []).map((n) => ({ ...n, time: relativeTime(n.createdAt) })),
    [data],
  );
  const unreadCount = notifications.filter((n) => !n.read).length;
  const markAllRead = useCallback(async () => {
    try {
      await notificationsApi.markAllRead();
    } catch (error) {
      console.warn("[notifications] markAllRead failed:", error);
    }
  }, []);
  return { notifications, unreadCount, loading, markAllRead };
}

const ETA_TICK_MS = 15_000;

/** Live ride by id (joins the ride's socket room), with a client-side ETA countdown. */
export function useRide(rideId: string | null) {
  const { data, error: loadError } = useLiveResource<{ ride: Ride }>(rideId ? `/rides/${rideId}` : null, ["ride"]);
  const ride = data?.ride ?? null;
  const [etaRemaining, setEtaRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (!rideId) return;
    const socket = connectSocket();
    const join = () => socket.emit("ride:join", rideId);
    join();
    socket.on("connect", join);
    return () => {
      socket.off("connect", join);
      socket.emit("ride:leave", rideId);
    };
  }, [rideId]);

  useEffect(() => {
    if (!ride || ride.status === "cancelled" || ride.status === "completed") {
      setEtaRemaining(ride?.etaMin ?? null);
      return;
    }
    const anchorMs = ride.createdAt ? new Date(ride.createdAt).getTime() : Date.now();
    const tick = () => {
      const elapsedMin = (Date.now() - anchorMs) / 60_000;
      setEtaRemaining(Math.max(0, Math.ceil(ride.etaMin - elapsedMin)));
    };
    tick();
    const interval = setInterval(tick, ETA_TICK_MS);
    return () => clearInterval(interval);
  }, [ride]);

  return { ride, etaRemaining, loadError };
}
