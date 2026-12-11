import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiSearch } from "react-icons/fi";
import { useShipments } from "../../hooks/data";
import { BackHeader, Screen } from "../../components/primitives";
import { TextField } from "../../components/TextField";
import { CardSkeleton, ShipmentCardBody } from "../../components/ShipmentCard";

const FILTERS = ["All", "Active", "Completed", "Cancelled"] as const;
const ACTIVE_STATUSES = ["In Transit", "At Sorting Centre", "Out for Delivery", "Pending Pickup"];

export function MyShipmentsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const { shipments, loading } = useShipments();

  const filtered = shipments.filter((s) => {
    const matchesFilter =
      filter === "All" ||
      (filter === "Active" && ACTIVE_STATUSES.includes(s.status)) ||
      (filter === "Completed" && s.status === "Delivered") ||
      (filter === "Cancelled" && s.status === "Cancelled");
    if (!matchesFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return s.trackingRef.toLowerCase().includes(q) || s.fromCity.toLowerCase().includes(q) || s.toCity.toLowerCase().includes(q);
  });

  return (
    <Screen>
      <BackHeader title="My Shipments" subtitle={`${shipments.length} total shipments`} onBack={() => navigate(-1)} />

      <div className="pt-5">
        <TextField icon={<FiSearch size={18} />} placeholder="Search by ID, city…" value={search} onChange={setSearch} type="search" />
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pt-4" role="tablist">
        {FILTERS.map((f) => {
          const active = filter === f;
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f)}
              className={`pressable shrink-0 rounded-full px-4 py-[7px] font-outfit-semibold text-[12px] ${active ? "bg-brand text-white" : "bg-surface text-muted"}`}
            >
              {f}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {loading ? (
          <>
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </>
        ) : (
          <>
            {filtered.length === 0 ? (
              <p className="pt-8 text-center text-subhead font-outfit text-muted">
                {shipments.length === 0 ? "No shipments yet. Book one from Ship Cargo." : "No shipments match your search."}
              </p>
            ) : null}
            {filtered.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => navigate(`/track?ref=${encodeURIComponent(s.trackingRef)}`)}
                className="pressable rounded-[18px] border-[1.322px] border-[rgba(27,67,50,0.08)] bg-white px-4 py-[15px] text-left transition-colors hover:border-brand"
              >
                <ShipmentCardBody shipment={s} showTrack />
              </button>
            ))}
          </>
        )}
      </div>
    </Screen>
  );
}
