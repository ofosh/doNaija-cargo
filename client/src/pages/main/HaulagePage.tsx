import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiCalendar, FiCheckCircle, FiInfo, FiMapPin } from "react-icons/fi";
import { submitHaulage, type TruckType } from "../../api";
import { errorMessage } from "../../lib/api";
import { BackHeader, ErrorText, FieldLabel, Screen, SectionLabel } from "../../components/primitives";
import { TextField } from "../../components/TextField";
import { Button } from "../../components/Button";
import { McIcon, type McIconName } from "../../components/Icons";

const TRUCK_TYPES: { key: TruckType; icon: McIconName; label: string; desc: string }[] = [
  { key: "flatbed", icon: "truck-flatbed", label: "Flatbed", desc: "Open cargo" },
  { key: "tipper", icon: "dump-truck", label: "Tipper", desc: "Sand & gravel" },
  { key: "container", icon: "package-variant-closed", label: "Container", desc: "Sealed load" },
  { key: "lowbed", icon: "truck-trailer", label: "Lowbed", desc: "Heavy plant" },
];

/** Today in the user's own timezone, as YYYY-MM-DD (what <input type="date"> uses). */
function todayLocal(): string {
  return dateKey(new Date());
}

/** The latest date the server accepts: one year from today. */
function oneYearAheadLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 365);
  return dateKey(d);
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const WEIGHT_RANGES = ["< 1 ton", "1–5 tons", "5–10 tons", "10–20 tons", "20+ tons"];

export function HaulagePage() {
  const navigate = useNavigate();
  const [truckType, setTruckType] = useState<TruckType>("flatbed");
  const [weightRange, setWeightRange] = useState("1–5 tons");
  const [pickup, setPickup] = useState("");
  const [delivery, setDelivery] = useState("");
  const [description, setDescription] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dateInput = useRef<HTMLInputElement>(null);
  // Fixed when the form opens: the earliest pickup date is the day they started.
  const [minDate] = useState(todayLocal);
  const [maxDate] = useState(oneYearAheadLocal);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const handleRequest = async () => {
    if (!pickup.trim() || !delivery.trim() || !description.trim()) {
      setError("Please fill in pickup, delivery, and cargo description.");
      return;
    }
    // Typed dates can bypass the calendar's min, so check again.
    if (pickupDate && pickupDate < minDate) {
      setError("Pickup date can't be in the past. Please choose today or a later date.");
      return;
    }
    if (pickupDate && pickupDate > maxDate) {
      setError("Pickup date can't be more than a year ahead.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await submitHaulage({ truckType, pickup: pickup.trim(), dropoff: delivery.trim(), description: description.trim(), weightRange, preferredDate: pickupDate.trim() });
      setSent(true);
      timer.current = setTimeout(() => navigate(-1), 1400);
    } catch (err) {
      setError(errorMessage(err, "Couldn't submit this request. Please try again."));
      setSubmitting(false);
    }
  };

  return (
    <Screen className="relative">
      <BackHeader title="Book Haulage" subtitle="Heavy cargo & bulk freight services" onBack={() => navigate(-1)} />

      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed left-1/2 top-4 z-50 flex w-[calc(100%-32px)] max-w-[448px] -translate-x-1/2 items-center gap-2 rounded-2xl bg-brand px-4 py-3 shadow-lg transition-opacity duration-200 ${sent ? "opacity-100" : "opacity-0"}`}
      >
        <FiCheckCircle size={18} color="#fff" className="shrink-0" />
        <span className="flex-1 text-footnote font-outfit-semibold text-white">{sent ? "Request sent — a consultant will call within 2 hours." : ""}</span>
      </div>

      <section className="pt-5">
        <h2 className="font-outfit-bold text-[12px] tracking-[0.48px] text-brand">TRUCK TYPE</h2>
        <div role="radiogroup" aria-label="Truck type" className="mt-[10px] grid grid-cols-4 gap-2">
          {TRUCK_TYPES.map((t) => {
            const active = truckType === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTruckType(t.key)}
                className={`pressable flex flex-col items-center gap-[6px] rounded-2xl border-[1.984px] px-2 py-3 ${active ? "border-brand bg-[rgba(27,67,50,0.05)]" : "border-border-brand bg-surface"}`}
              >
                <McIcon name={t.icon} size={28} color={active ? "#1B4332" : "#374151"} />
                <span className={`font-outfit-bold text-[11.5px] ${active ? "text-brand" : "text-body"}`}>{t.label}</span>
                <span className="text-center font-outfit text-[9.5px] text-muted">{t.desc}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-4 flex flex-col gap-4 rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.07)] bg-[#EEF1EF] px-4 py-[18px]">
        <SectionLabel label="ROUTE DETAILS" />
        <label className="flex flex-col gap-1">
          <FieldLabel variant="brand">PICKUP LOCATION</FieldLabel>
          <TextField icon={<FiMapPin size={18} />} placeholder="e.g. 5 Industrial Ave, Apapa" ariaLabel="Pickup location" value={pickup} onChange={setPickup} />
        </label>
        <label className="flex flex-col gap-1">
          <FieldLabel variant="brand">DELIVERY LOCATION</FieldLabel>
          <TextField icon={<FiMapPin size={18} />} placeholder="e.g. Plot 12, Idu Industrial, Abuja" ariaLabel="Delivery location" value={delivery} onChange={setDelivery} />
        </label>
      </section>

      <section className="mt-[14px] flex flex-col gap-4 rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.07)] bg-surface px-4 py-[18px]">
        <SectionLabel label="CARGO DETAILS" />
        <label className="flex flex-col gap-1">
          <FieldLabel variant="brand">CARGO DESCRIPTION</FieldLabel>
          <TextField placeholder="e.g. Steel rods, 50 bundles" ariaLabel="Cargo description" value={description} onChange={setDescription} />
        </label>

        <div className="flex flex-col gap-1">
          <FieldLabel variant="brand">WEIGHT RANGE</FieldLabel>
          <div role="radiogroup" aria-label="Weight range" className="flex flex-wrap gap-2 pt-2">
            {WEIGHT_RANGES.map((w) => {
              const active = weightRange === w;
              return (
                <button
                  key={w}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setWeightRange(w)}
                  className={`pressable rounded-full border-[1.322px] px-[14px] py-[7px] font-outfit-semibold text-[12px] ${active ? "border-brand bg-brand text-white" : "border-[rgba(27,67,50,0.15)] bg-white text-[#6B7280]"}`}
                >
                  {w}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <FieldLabel variant="brand">PREFERRED PICKUP DATE</FieldLabel>
          <div
            className="flex cursor-pointer items-center gap-3 rounded-xl border-[1.322px] border-border-brand bg-surface px-[15px] py-[13px] focus-within:border-brand"
            onClick={() => {
              try {
                dateInput.current?.showPicker?.();
              } catch {
                dateInput.current?.focus(); // browsers without showPicker still let you type the date
              }
            }}
          >
            <FiCalendar size={18} className="shrink-0 text-body" />
            <input
              ref={dateInput}
              type="date"
              aria-label="Preferred pickup date"
              min={minDate}
              max={maxDate}
              value={pickupDate}
              onChange={(e) => setPickupDate(e.target.value)}
              className={`min-w-0 flex-1 cursor-pointer bg-transparent text-body font-outfit outline-none [&::-webkit-calendar-picker-indicator]:hidden ${pickupDate ? "text-ink" : "text-muted"}`}
            />
          </div>
          <span className="font-outfit text-[11px] text-muted">Choose today or a later date.</span>
        </label>
      </section>

      <div className="mt-[14px] flex items-start gap-[10px] rounded-2xl border-[0.661px] border-[rgba(30,58,95,0.09)] bg-[rgba(30,58,95,0.05)] px-[15px] py-3">
        <FiInfo size={18} color="#374151" className="mt-px shrink-0" />
        <p className="flex-1 text-footnote font-outfit text-body">A haulage consultant will call you within 2 hours of booking to confirm pricing and logistics.</p>
      </div>

      <ErrorText className="pt-4">{error}</ErrorText>

      <div className="py-5">
        <Button label="Request Haulage" onClick={handleRequest} loading={submitting} disabled={sent} />
      </div>
    </Screen>
  );
}
