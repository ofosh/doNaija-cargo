import { FiMapPin } from "react-icons/fi";
import type { Shipment } from "../lib/types";

export const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  "In Transit": { bg: "bg-[rgba(30,58,95,0.08)]", text: "text-navy" },
  Delivered: { bg: "bg-[rgba(27,67,50,0.09)]", text: "text-brand" },
  "At Sorting Centre": { bg: "bg-[#ede9fe]", text: "text-[#7c3aed]" },
  "Out for Delivery": { bg: "bg-[#e0f2fe]", text: "text-[#0284c7]" },
  "Pending Pickup": { bg: "bg-[#fef3c7]", text: "text-[#d97706]" },
  Cancelled: { bg: "bg-[#fee2e2]", text: "text-[#dc2626]" },
};

export function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-NG", { month: "short", day: "numeric", year: "numeric" });
}

export function CardSkeleton({ lines = 2 }: { lines?: 1 | 2 }) {
  return (
    <div className="animate-pulse rounded-[18px] border-[1.322px] border-[rgba(27,67,50,0.08)] bg-white px-4 py-[15px]" aria-hidden>
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-[6px]">
          <div className="h-[11px] w-20 rounded-full bg-surface" />
          <div className="h-[13px] w-28 rounded-full bg-surface" />
        </div>
        <div className="h-5 w-24 rounded-full bg-surface" />
      </div>
      <div className="mt-4 h-[14px] w-full rounded-full bg-surface" />
      {lines === 2 ? (
        <div className="mt-4 flex gap-3">
          <div className="h-5 w-16 rounded-lg bg-surface" />
          <div className="h-5 w-14 rounded-lg bg-surface" />
        </div>
      ) : null}
    </div>
  );
}

/** Route line + cargo chips, shared by My Shipments and Order History. */
export function ShipmentCardBody({ shipment, showTrack = false }: { shipment: Shipment; showTrack?: boolean }) {
  const style = STATUS_STYLES[shipment.status] ?? { bg: "bg-surface", text: "text-muted" };
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-outfit-medium text-[11px] text-muted">{formatDate(shipment.createdAt)}</p>
          <p className="pt-[2px] font-outfit-extrabold text-[13px] tracking-[0.26px] text-ink">{shipment.trackingRef}</p>
        </div>
        <span className={`shrink-0 rounded-full px-[10px] py-1 font-outfit-bold text-[10.5px] tracking-[0.21px] ${style.bg} ${style.text}`}>{shipment.status}</span>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div className="flex min-w-0 items-center gap-[6px]">
          <span className="size-2 shrink-0 rounded-full bg-brand" />
          <span className="truncate font-outfit-bold text-[13px] text-ink">{shipment.fromCity}</span>
        </div>
        <div className="h-[1.5px] min-w-4 flex-1 rounded-full bg-[rgba(27,67,50,0.12)]" />
        <div className="flex min-w-0 items-center gap-[6px]">
          <FiMapPin size={14} color="#111827" className="shrink-0" />
          <span className="truncate font-outfit-bold text-[13px] text-ink">{shipment.toCity}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <span className="rounded-lg bg-surface px-[10px] py-1 font-outfit-medium text-[11px] text-[#6B7280]">{shipment.cargo.type}</span>
        <span className="rounded-lg bg-surface px-[10px] py-1 font-outfit-medium text-[11px] text-[#6B7280]">{shipment.cargo.weightKg} kg</span>
        {showTrack ? <span className="ml-auto font-outfit-bold text-[12px] text-brand">Track →</span> : null}
      </div>
    </>
  );
}
