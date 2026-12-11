import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { FiArrowRight, FiCheck, FiMapPin, FiShield } from "react-icons/fi";
import { bookShipment, getEstimate, SERVICE_TIER_META } from "../../api";
import { errorMessage } from "../../lib/api";
import { formatCurrency } from "../../lib/currency";
import type { ServiceTier, ShipmentDetails } from "../../lib/types";
import { useSettings } from "../../context/SettingsContext";
import { BackHeader, ErrorText, Screen, Spinner, Switch } from "../../components/primitives";
import { Button } from "../../components/Button";

export function EstimatePage() {
  const location = useLocation();
  const details = location.state as ShipmentDetails | null;
  // Arrived here without a quote (e.g. a page refresh) — start over.
  if (!details?.tiers) return <Navigate to="/ship" replace />;
  return <Estimate details={details} />;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-subhead font-outfit text-[#6B7280]">{label}</span>
      <span className="text-subhead font-outfit-semibold text-body">{value}</span>
    </div>
  );
}

function Estimate({ details }: { details: ShipmentDetails }) {
  const navigate = useNavigate();
  const { currency } = useSettings();
  const { senderName, pickupAddress, receiverName, deliveryAddress, cargoType, weightKg, dimensions, pickupPlaceId, deliveryPlaceId, distanceKm } = details;
  const [service, setService] = useState<ServiceTier>("express");
  const [insured, setInsured] = useState(false);
  const [tiers, setTiers] = useState(details.tiers);
  const [estimating, setEstimating] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState("");

  const breakdown = tiers[service];

  const handleInsuredChange = async (next: boolean) => {
    setInsured(next);
    setEstimating(true);
    setError("");
    try {
      // Insurance changes the server-computed total, so re-ask the server.
      // Place ids must go back too, or the distance component drops out.
      const estimate = await getEstimate({ weightKg, insured: next, originPlaceId: pickupPlaceId, destinationPlaceId: deliveryPlaceId });
      setTiers(estimate.tiers);
    } catch (err) {
      setInsured(!next);
      setError(errorMessage(err, "Couldn't update the estimate. Please try again."));
    } finally {
      setEstimating(false);
    }
  };

  const handleConfirmAndBook = async () => {
    setError("");
    setBooking(true);
    try {
      const { trackingRef } = await bookShipment({
        sender: { name: senderName, address: pickupAddress, placeId: pickupPlaceId },
        receiver: { name: receiverName, address: deliveryAddress, placeId: deliveryPlaceId },
        cargo: { type: cargoType, weightKg, dimensions },
        serviceTier: service,
        insured,
      });
      navigate("/ship/confirmed", { replace: true, state: { trackingRef } });
    } catch (err) {
      setError(errorMessage(err, "Couldn't book this shipment. Please try again."));
      setBooking(false);
    }
  };

  return (
    <Screen>
      <BackHeader title="Shipment Estimate" subtitle="Review your quote before confirming" onBack={() => navigate(-1)} />

      <section className="relative mt-5 overflow-hidden rounded-[20px] bg-brand px-[18px] py-4">
        <div className="absolute -right-[15px] -top-[30px] size-[120px] rounded-full bg-white/5" />
        <p className="relative font-outfit-semibold text-[10px] tracking-[0.8px] text-white/60">SHIPMENT SUMMARY</p>
        <div className="relative flex gap-3 pt-[10px]">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] text-white/55">FROM</p>
            <p className="truncate pt-[2px] font-outfit-bold text-[13px] text-white">{senderName}</p>
            <p className="truncate font-outfit text-[11px] text-white/65">{pickupAddress}</p>
          </div>
          <div className="flex items-center justify-center pt-[6px]">
            <span className="flex size-7 items-center justify-center rounded-full bg-white/15">
              <FiArrowRight size={14} color="#fff" />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] text-white/55">TO</p>
            <p className="truncate pt-[2px] font-outfit-bold text-[13px] text-white">{receiverName}</p>
            <p className="truncate font-outfit text-[11px] text-white/65">{deliveryAddress}</p>
          </div>
        </div>
        <div className="relative mt-3 flex gap-4 border-t-[0.661px] border-white/15 pt-[10px]">
          {[
            ["Type", cargoType],
            ["Weight", `${weightKg} kg`],
            ["Dimensions", dimensions],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="font-outfit-medium text-[9.5px] text-white/50">{label}</p>
              <p className="font-outfit-bold text-[12px] text-white">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="pt-4">
        <h2 className="font-outfit-bold text-[12px] tracking-[0.48px] text-brand">SELECT SERVICE</h2>
        <div role="radiogroup" aria-label="Service" className="mt-[10px] flex flex-col gap-2">
          {SERVICE_TIER_META.map((s) => {
            const active = service === s.key;
            return (
              <button
                key={s.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setService(s.key)}
                className={`pressable flex items-center gap-3 rounded-2xl border-[1.984px] px-[15px] py-[13px] text-left ${active ? "border-brand bg-[#EEF1EF]" : "border-[rgba(27,67,50,0.09)] bg-surface"}`}
              >
                <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border-[1.984px] ${active ? "border-brand bg-brand" : "border-[#D1D5DB] bg-white"}`}>
                  {active ? <span className="size-[7px] rounded-full bg-white" /> : null}
                </span>
                <span className="flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`text-headline font-outfit-semibold ${active ? "text-brand" : "text-ink"}`}>{s.name}</span>
                    {s.badge ? (
                      <span className={`rounded-md px-[7px] py-[2px] font-outfit-bold text-[9.5px] tracking-[0.38px] ${active ? "bg-[rgba(27,67,50,0.09)] text-brand" : "bg-border text-muted"}`}>
                        {s.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="block pt-px text-footnote font-outfit text-muted">{s.eta}</span>
                </span>
                <span className={`font-outfit-extrabold text-[15px] ${active ? "text-brand" : "text-body"}`}>{formatCurrency(tiers[s.key].total, currency)}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-[14px] flex flex-col gap-3 rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.07)] bg-surface px-[18px] py-4">
        <div className="flex items-center gap-2">
          <h2 className="font-outfit-bold text-[12px] tracking-[0.48px] text-brand">PRICE BREAKDOWN</h2>
          {estimating ? <Spinner size={14} /> : null}
        </div>
        <Row label="Base rate" value={formatCurrency(breakdown.base, currency)} />
        <Row label={`Weight charge (${weightKg} kg × ${formatCurrency(220, currency)})`} value={formatCurrency(breakdown.weightCharge, currency)} />
        {breakdown.distanceCharge > 0 ? (
          <Row label={`Distance${distanceKm ? ` (${distanceKm} km)` : ""}`} value={formatCurrency(breakdown.distanceCharge, currency)} />
        ) : null}
        <Row label="Fuel surcharge" value={formatCurrency(breakdown.fuel, currency)} />
        <div className="flex items-center justify-between border-t-[0.661px] border-[rgba(27,67,50,0.1)] pt-3">
          <div className="flex items-center gap-2">
            <FiShield size={18} color="#374151" />
            <div>
              <p className="text-subhead font-outfit-medium text-body">Cargo Insurance</p>
              <p className="text-footnote font-outfit text-muted">Covers loss & damage</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-footnote font-outfit text-muted">+{formatCurrency(500, currency)}</span>
            <Switch checked={insured} onChange={handleInsuredChange} disabled={estimating} label="Cargo insurance" />
          </div>
        </div>
        <div className="flex items-center justify-between border-t-[1.322px] border-[rgba(27,67,50,0.12)] pt-3">
          <span className="text-headline font-outfit-semibold text-ink">Total Estimate</span>
          <span className="text-title font-outfit-black text-brand">{formatCurrency(breakdown.total, currency)}</span>
        </div>
      </section>

      <div className="mt-[14px] flex items-center gap-[10px] rounded-2xl border-[0.661px] border-[rgba(30,58,95,0.09)] bg-[rgba(30,58,95,0.05)] px-[15px] py-3">
        <FiMapPin size={20} color="#1e3a5f" className="shrink-0" />
        <div className="flex-1">
          <p className="text-footnote font-outfit-semibold text-navy">
            Estimated delivery: <span className="font-outfit-black">{SERVICE_TIER_META.find((s) => s.key === service)?.eta}</span>
          </p>
          <p className="pt-px text-footnote font-outfit text-muted">Pickup scheduled within 24 hours of booking</p>
        </div>
      </div>

      <ErrorText className="pt-4">{error}</ErrorText>

      <div className="pt-5">
        <Button label="Confirm & Book" icon={<FiCheck size={16} color="#fff" />} onClick={handleConfirmAndBook} loading={booking} />
        <p className="pt-[10px] text-center text-footnote font-outfit text-muted">You won't be charged until pickup is confirmed.</p>
      </div>
    </Screen>
  );
}
