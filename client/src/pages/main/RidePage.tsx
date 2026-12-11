import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { requestRide, VEHICLE_RATE_PREVIEW } from "../../api";
import { errorMessage } from "../../lib/api";
import { formatCurrency } from "../../lib/currency";
import type { VehicleType } from "../../lib/types";
import { useSettings } from "../../context/SettingsContext";
import { AppHeader } from "../../components/Navigation";
import { MapIllustration } from "../../components/illustrations";
import { McIcon, type McIconName } from "../../components/Icons";
import { AddressField, type AddressValue } from "../../components/AddressField";
import { Button } from "../../components/Button";

const VEHICLES: { key: VehicleType; icon: McIconName; label: string; desc: string }[] = [
  { key: "bike", icon: "moped", label: "Bike", desc: "Small items" },
  { key: "tricycle", icon: "rickshaw", label: "Tricycle", desc: "Medium loads" },
  { key: "van", icon: "van-utility", label: "Van", desc: "Heavy cargo" },
];

/** Decorative only — real positions are shown once a rider is matched. */
const NEARBY_RIDERS = [
  { left: "16%", top: "26%", delay: 0 },
  { left: "47%", top: "19%", delay: 200 },
  { left: "67%", top: "42%", delay: 450 },
  { left: "29%", top: "48%", delay: 100 },
  { left: "75%", top: "22%", delay: 350 },
];

function BobbingPin({ delay }: { delay: number }) {
  return (
    <div className="flex h-[30px] w-[34px] animate-bob items-center justify-center rounded-[10px] bg-white shadow-md" style={{ animationDelay: `${delay}ms` }}>
      <McIcon name="moped" size={20} color="#1B4332" />
    </div>
  );
}

/** Map-backed layout shared by the ride request and live-ride pages. */
export function MapLayout({ children, overlay }: { children: React.ReactNode; overlay?: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[680px] flex-1 flex-col bg-[#C8DCC5]">
      {/* Map plus markers share one box, so marker percentages are map coordinates. */}
      <div className="absolute inset-x-0 top-0 h-[420px] desk:h-full">
        <MapIllustration className="absolute inset-0" />
        {overlay}
      </div>
      <div className="relative">
        <AppHeader />
      </div>
      <div className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-[480px] rounded-t-3xl bg-white px-[18px] pb-4 pt-5 shadow-lg desk:bottom-6 desk:rounded-3xl">
        <div className="flex justify-center">
          <div className="h-1 w-9 rounded-full bg-[#D1D5DB]" />
        </div>
        {children}
      </div>
    </div>
  );
}

export function RidePage() {
  const navigate = useNavigate();
  const { currency } = useSettings();
  const [vehicle, setVehicle] = useState<VehicleType>("bike");
  // No pre-filled address: one the user didn't enter is one they might not notice.
  const [pickup, setPickup] = useState<AddressValue>({ address: "" });
  const [destination, setDestination] = useState<AddressValue>({ address: "" });
  const [error, setError] = useState("");
  const [requesting, setRequesting] = useState(false);

  const preview = VEHICLE_RATE_PREVIEW[vehicle];

  const handleRequest = async () => {
    if (!pickup.address.trim()) return setError("Enter a pickup location.");
    if (!destination.address.trim()) return setError("Enter a delivery destination.");
    setError("");
    setRequesting(true);
    try {
      const { id } = await requestRide({
        pickup: pickup.address.trim(),
        dropoff: destination.address.trim(),
        vehicleType: vehicle,
        pickupPlaceId: pickup.placeId,
        dropoffPlaceId: destination.placeId,
      });
      navigate(`/ride/${id}`);
    } catch (err) {
      setError(errorMessage(err, "Couldn't request a rider. Please try again."));
      setRequesting(false);
    }
  };

  return (
    <MapLayout
      overlay={NEARBY_RIDERS.map((r, i) => (
        <div key={i} className="absolute" style={{ left: r.left, top: r.top }}>
          <BobbingPin delay={r.delay} />
        </div>
      ))}
    >
      <h1 className="pt-4 text-headline font-outfit-semibold text-ink">Book a Rider</h1>

      <div className="mt-[14px] flex flex-col gap-2">
        <AddressField placeholder="Pickup location" value={pickup} onChange={setPickup} />
        <AddressField
          placeholder="Delivery destination"
          value={destination}
          onChange={(v) => {
            setDestination(v);
            setError("");
          }}
        />
      </div>
      {error ? <p role="alert" className="pt-2 text-footnote font-outfit-semibold text-danger">{error}</p> : null}

      <p className="pt-4 font-outfit-semibold text-[11px] tracking-[0.55px] text-muted">VEHICLE TYPE</p>
      <div role="radiogroup" aria-label="Vehicle type" className="mt-2 grid grid-cols-3 gap-2">
        {VEHICLES.map((v) => {
          const active = vehicle === v.key;
          return (
            <button
              key={v.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setVehicle(v.key)}
              className={`pressable flex flex-col items-center gap-1 rounded-xl border-[1.984px] px-[6px] py-[10px] ${active ? "border-brand bg-[rgba(27,67,50,0.06)]" : "border-border-brand bg-surface"}`}
            >
              <McIcon name={v.icon} size={22} color={active ? "#1B4332" : "#374151"} />
              <span className={`font-outfit-bold text-[11px] ${active ? "text-brand" : "text-body"}`}>{v.label}</span>
              <span className="font-outfit text-[9.5px] text-muted">{v.desc}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-[14px] flex items-center justify-between rounded-xl border-[0.661px] border-[rgba(27,67,50,0.07)] bg-surface px-[14px] py-3">
        <div>
          <p className="font-outfit-semibold text-[10px] tracking-[0.4px] text-muted">PRICE ESTIMATE · FROM</p>
          <p className="font-outfit-extrabold text-[20px] text-ink">{formatCurrency(preview.priceEstimate, currency)}</p>
        </div>
        <div className="text-right">
          <p className="font-outfit-semibold text-[10px] tracking-[0.4px] text-muted">ETA</p>
          <p className="font-outfit-bold text-[16px] text-brand">~{preview.etaMin} min</p>
        </div>
      </div>

      <div className="pt-[14px]">
        <Button label="Request Rider" onClick={handleRequest} loading={requesting} />
      </div>
    </MapLayout>
  );
}
