import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { FiCheck, FiMapPin, FiSearch, FiTruck } from "react-icons/fi";
import { advanceTracking, MILESTONE_STAGE_LABELS } from "../../api";
import { api, errorMessage } from "../../lib/api";
import type { Milestone } from "../../lib/types";
import { useTrackedShipment } from "../../hooks/data";
import { AppHeader } from "../../components/Navigation";
import { MapIllustration } from "../../components/illustrations";
import { PulsingMarker, Spinner } from "../../components/primitives";

type TimelineStep = { label: string; state: "done" | "current" | "pending"; timestamp: string | null; location: string | null };

/** Pads the stages that have no milestone yet as "pending". */
function buildTimeline(milestones: Milestone[]): TimelineStep[] {
  const reached = new Map(milestones.map((m) => [m.label, m]));
  return MILESTONE_STAGE_LABELS.map((label) => {
    const found = reached.get(label);
    if (!found) return { label, state: "pending", timestamp: null, location: null };
    return { label, state: found.state, timestamp: found.timestamp, location: found.location };
  });
}

function formatMilestoneDetail(step: TimelineStep) {
  if (step.state === "pending") return "Pending";
  if (!step.timestamp) return step.location ?? "";
  const when = new Date(step.timestamp).toLocaleString("en-NG", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return step.location ? `${when} · ${step.location}` : when;
}

function MilestoneBullet({ state }: { state: TimelineStep["state"] }) {
  if (state === "current") {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center">
        <PulsingMarker size={12} ringSize={22} />
      </span>
    );
  }
  return (
    <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border-[1.984px] ${state === "done" ? "border-brand bg-brand" : "border-[#D1D5DB] bg-white"}`}>
      {state === "done" ? <FiCheck size={10} color="#fff" strokeWidth={3} /> : null}
    </span>
  );
}

export function TrackPage() {
  const [params, setParams] = useSearchParams();
  const activeTrackingRef = params.get("ref")?.trim().toUpperCase() || null;
  const [queryInput, setQueryInput] = useState(activeTrackingRef ?? "");
  const [advancing, setAdvancing] = useState(false);
  const [advanceError, setAdvanceError] = useState("");
  const [canAdvance, setCanAdvance] = useState(false);
  const { shipment, loading, notFound } = useTrackedShipment(activeTrackingRef);

  useEffect(() => {
    api<{ canAdvance: boolean }>("/tracking/config")
      .then((r) => setCanAdvance(r.canAdvance))
      .catch(() => setCanAdvance(false));
  }, []);

  const timeline = shipment ? buildTimeline(shipment.milestones ?? []) : [];
  const currentStep = timeline.find((s) => s.state === "current");
  const isDelivered = shipment?.status === "Delivered";

  const handleTrack = (e?: FormEvent) => {
    e?.preventDefault();
    const query = queryInput.trim().toUpperCase();
    if (!query) return;
    setParams({ ref: query });
  };

  const handleAdvance = async () => {
    if (!shipment) return;
    setAdvanceError("");
    setAdvancing(true);
    try {
      await advanceTracking(shipment.trackingRef);
    } catch (err) {
      setAdvanceError(errorMessage(err, "Couldn't advance tracking."));
    } finally {
      setAdvancing(false);
    }
  };

  return (
    <div className="mx-auto w-full desk:max-w-[1160px] desk:pt-6">
      <AppHeader />
      <div className="px-4 pb-6 pt-4">
        <h1 className="text-title font-outfit-bold text-ink">Track Shipment</h1>
        <p className="pt-1 text-subhead font-outfit text-muted">Real-time cargo tracking</p>

        <div className="desk:flex desk:items-start desk:gap-5">
          <div className="desk:flex-1">
            <div className="relative mt-4 h-[150px] overflow-hidden rounded-2xl border-[0.661px] border-border-brand desk:h-[320px]">
              <MapIllustration />
              <div className="absolute left-[25%] top-[37%] flex animate-drift flex-col items-center">
                <div className="flex items-center gap-1 rounded-[10px] bg-brand px-2 py-[5px] shadow">
                  <FiTruck size={14} color="#fff" />
                  <span className="font-outfit-bold text-[9px] text-white">{shipment?.status ?? "Tracking"}</span>
                </div>
                <div className="mt-[2px]">
                  <PulsingMarker size={9} ringSize={26} />
                </div>
              </div>
              <span className="absolute bottom-3 left-3 max-w-[45%] truncate font-outfit-semibold text-[9px] uppercase tracking-[0.45px] text-brand opacity-70">
                {shipment?.fromCity ?? "LAGOS, NG"}
              </span>
              <span className="absolute right-3 top-3 max-w-[45%] truncate font-outfit-semibold text-[9px] uppercase tracking-[0.45px] text-navy opacity-70">
                {shipment?.toCity ?? "ABUJA, NG"}
              </span>
            </div>

            <form onSubmit={handleTrack} className="mt-4 flex items-center gap-2 rounded-2xl border-[1.984px] border-brand bg-[#EEF1EF] px-[14px] py-[10px]">
              <FiMapPin size={18} color="#1B4332" className="shrink-0" />
              <input
                className="min-w-0 flex-1 bg-transparent font-outfit-medium text-[13px] uppercase text-ink outline-none placeholder:normal-case"
                placeholder="Enter tracking ID, e.g. DN-2024-08741"
                aria-label="Tracking ID"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                autoCapitalize="characters"
                enterKeyHint="search"
              />
              <button type="submit" disabled={loading && !!activeTrackingRef} className="pressable flex min-w-[64px] items-center justify-center rounded-[10px] bg-brand px-[14px] py-[7px]">
                {loading && activeTrackingRef ? <Spinner size={16} color="#fff" /> : <span className="text-footnote font-outfit-extrabold tracking-[0.72px] text-white">Track</span>}
              </button>
            </form>
            {notFound ? <p className="pt-2 text-footnote font-outfit-semibold text-danger">No shipment found for that tracking ID.</p> : null}
          </div>

          <div className="desk:flex-1">
            {!activeTrackingRef ? (
              <div className="mt-4 flex flex-col items-center rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.08)] bg-surface p-8">
                <FiSearch size={28} color="#697971" />
                <p className="pt-3 text-center text-subhead font-outfit text-muted">Enter a tracking ID above to see live status and milestones.</p>
              </div>
            ) : null}

            {shipment ? (
              <>
                <section className="mt-4 flex flex-col gap-1 rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.08)] bg-surface p-[18px]">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-outfit-semibold text-[11px] tracking-[0.55px] text-muted">TRACKING ID · {shipment.trackingRef}</p>
                      <p className="pt-1 text-headline font-outfit-semibold text-ink">Status:</p>
                      <p className="text-headline font-outfit-semibold text-brand">{shipment.status}</p>
                      <span className="mt-2 inline-flex items-center gap-[6px] rounded-full bg-[rgba(27,67,50,0.09)] px-3 py-[5px]">
                        <span className="size-[7px] rounded-full bg-brand" />
                        <span className="font-outfit-bold text-[12px] text-brand">{currentStep ? currentStep.label : shipment.status}</span>
                      </span>
                    </div>
                    <FiMapPin size={44} color="#1B4332" style={{ opacity: 0.85 }} />
                  </div>

                  <div className="mt-3 flex gap-6 border-t-[0.661px] border-[rgba(27,67,50,0.1)] pt-3">
                    <div className="min-w-0">
                      <p className="font-outfit-medium text-[10px] text-muted">FROM</p>
                      <p className="truncate pt-[2px] font-outfit-bold text-[13px] text-ink">{shipment.fromCity}</p>
                    </div>
                    <span className="font-outfit text-[16px] text-brand">→</span>
                    <div className="min-w-0">
                      <p className="font-outfit-medium text-[10px] text-muted">TO</p>
                      <p className="truncate pt-[2px] font-outfit-bold text-[13px] text-ink">{shipment.toCity}</p>
                    </div>
                    <div className="ml-auto shrink-0 text-right">
                      <p className="font-outfit-medium text-[10px] text-muted">WEIGHT</p>
                      <p className="pt-[2px] font-outfit-bold text-[13px] text-ink">{shipment.cargo.weightKg} kg</p>
                    </div>
                  </div>
                </section>

                <section className="mt-[14px] rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.08)] bg-white p-[18px]">
                  <h2 className="font-outfit-bold text-[13px] tracking-[0.39px] text-brand">SHIPMENT MILESTONES</h2>
                  <ol className="mt-4 flex flex-col gap-5">
                    {timeline.map((step) => (
                      <li key={step.label} className="flex items-start gap-4">
                        <MilestoneBullet state={step.state} />
                        <div className="flex-1 pt-px">
                          <p className={`text-subhead font-outfit-bold ${step.state === "pending" ? "text-[#9CA3AF]" : "text-ink"}`}>{step.label}</p>
                          <p className="pt-[2px] text-footnote font-outfit text-muted">{formatMilestoneDetail(step)}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>

                {canAdvance ? (
                  <section className="mt-[14px] rounded-2xl border-[1.322px] border-dashed border-[#D1D5DB] bg-[#FAFAF9] p-4">
                    <p className="pb-2 font-outfit-bold text-[11px] tracking-[0.44px] text-muted">DEV / OPERATOR · simulates the next tracking webhook event</p>
                    <button
                      type="button"
                      onClick={handleAdvance}
                      disabled={advancing || isDelivered}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl py-[10px] ${isDelivered ? "bg-border" : "bg-ink"}`}
                    >
                      {advancing ? (
                        <Spinner size={16} color="#fff" />
                      ) : (
                        <span className="font-outfit-bold text-[12.5px] text-white">{isDelivered ? "Delivered — nothing left to advance" : "Advance to next milestone"}</span>
                      )}
                    </button>
                    {advanceError ? <p className="pt-2 font-outfit-semibold text-[11.5px] text-danger">{advanceError}</p> : null}
                  </section>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
