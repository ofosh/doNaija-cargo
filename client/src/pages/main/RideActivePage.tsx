import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiMessageCircle, FiMessageSquare, FiPhone, FiStar } from "react-icons/fi";
import { cancelRide } from "../../api";
import { errorMessage } from "../../lib/api";
import { formatCurrency } from "../../lib/currency";
import { projectToMap } from "../../lib/projectToMap";
import { useRide } from "../../hooks/data";
import { useChat } from "../../context/ChatContext";
import { useSettings } from "../../context/SettingsContext";
import { McIcon } from "../../components/Icons";
import { PulsingMarker, Spinner } from "../../components/primitives";
import { Sheet } from "../../components/Sheet";
import { MapLayout } from "./RidePage";

export function RideActivePage() {
  const { rideId = "" } = useParams();
  const navigate = useNavigate();
  const { currency } = useSettings();
  const [sheet, setSheet] = useState<"none" | "contact" | "cancel">("none");
  const [message, setMessage] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const { unreadCount, sendMessage, openThread } = useChat();
  const { ride, etaRemaining, loadError } = useRide(rideId);
  const rider = ride?.rider ?? null;

  // Bind chat to this ride so quick-sends land in the right thread.
  useEffect(() => {
    openThread(rideId);
  }, [openThread, rideId]);

  const matched = (ride?.status === "matched" || ride?.status === "arriving" || ride?.status === "in_progress") && rider !== null;
  // Dispatch found nobody nearby — a real outcome that must be shown.
  const noDrivers = ride?.status === "no_drivers";
  const finished = ride?.status === "cancelled" || ride?.status === "completed";

  const handleQuickSend = async () => {
    if (!message.trim()) return;
    try {
      await sendMessage(message);
      setMessage("");
      setSheet("none");
      navigate(`/ride/${rideId}/chat`);
    } catch (err) {
      setError(errorMessage(err, "Couldn't send that message."));
    }
  };

  const handleConfirmCancel = async () => {
    setError("");
    setCancelling(true);
    try {
      await cancelRide(rideId);
      setSheet("none");
      navigate("/ride", { replace: true });
    } catch (err) {
      setError(errorMessage(err, "Couldn't cancel this ride. Please try again."));
    } finally {
      setCancelling(false);
    }
  };

  // The marker follows the driver's reported GPS; CSS transitions smooth the
  // movement between pings. No pings = no marker, rather than a guess.
  const mapPosition = projectToMap(ride?.riderLocation ?? null, ride?.pickupLocation ?? null);

  const headline = matched
    ? "Rider is on the way!"
    : noDrivers
      ? "No riders available nearby"
      : ride?.status === "cancelled"
        ? "Ride cancelled"
        : ride?.status === "completed"
          ? "Delivery complete"
          : "Finding your rider…";

  return (
    <MapLayout
      overlay={
        <>
          {mapPosition ? (
            <div
              className="absolute transition-[left,top] ease-out"
              style={{ left: `${mapPosition.leftPct}%`, top: `${mapPosition.topPct}%`, transitionDuration: "900ms" }}
            >
              <div className="flex size-8 items-center justify-center rounded-full bg-white shadow">
                <McIcon name="moped" size={18} color="#1B4332" />
              </div>
            </div>
          ) : null}
          {/* Pickup point, where the map is centred. */}
          <div className="absolute left-1/2 top-1/2">
            <PulsingMarker size={10} ringSize={30} />
          </div>
        </>
      }
    >
      <div className="mt-4 flex items-center gap-2">
        <span className={`size-2 rounded-full ${noDrivers ? "bg-[#B45309]" : "bg-brand"}`} />
        <h1 className="font-outfit-bold text-[14px] text-ink" aria-live="polite">
          {headline}
        </h1>
        {matched ? <span className="ml-auto font-outfit-semibold text-[13px] text-brand">~{etaRemaining} min away</span> : null}
      </div>

      {loadError ? <p className="pt-3 font-outfit-semibold text-[12px] text-danger">{errorMessage(loadError, "Couldn't load this ride.")}</p> : null}

      {noDrivers ? (
        <div className="mt-3 flex flex-col gap-3 rounded-2xl bg-[#FEF3C7] p-3">
          <p className="font-outfit text-[12.5px] leading-[18px] text-[#78350F]">We couldn't find a rider near your pickup point right now. Nothing has been charged.</p>
          <button type="button" onClick={() => navigate("/ride", { replace: true })} className="pressable rounded-xl bg-brand py-3 font-outfit-bold text-[13px] text-white">
            Try again
          </button>
        </div>
      ) : null}

      {matched && rider ? (
        <>
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-surface p-3">
            <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-white text-[28px]" aria-hidden>
              🧑🏾
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-outfit-bold text-[16px] text-ink">{rider.name}</p>
              <p className="flex items-center gap-1">
                <FiStar size={12} color="#F59E0B" fill="#F59E0B" />
                <span className="font-outfit-semibold text-[11px] text-body">{rider.rating}</span>
                <span className="font-outfit text-[11px] text-muted">· {rider.trips} trips completed</span>
              </p>
            </div>
            <span className="rounded-full bg-[rgba(27,67,50,0.1)] px-[10px] py-1 font-outfit-bold text-[10px] tracking-[0.3px] text-brand">ONLINE</span>
          </div>

          <div className="mt-3 flex justify-between rounded-2xl border-[0.661px] border-border-brand px-4 py-3">
            <div>
              <p className="font-outfit text-[11px] text-muted">Vehicle</p>
              <p className="pt-1 font-outfit-bold text-[13px] text-ink">{rider.vehicle}</p>
            </div>
            <div>
              <p className="font-outfit text-[11px] text-muted">Plate</p>
              <p className="pt-1 font-outfit-bold text-[13px] text-ink">{rider.plate}</p>
            </div>
            <div className="text-right">
              <p className="font-outfit text-[11px] text-muted">ETA</p>
              <p className="pt-1 font-outfit-bold text-[13px] text-brand">~{etaRemaining} min</p>
            </div>
          </div>
        </>
      ) : !noDrivers && !finished ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-surface p-3">
          <Spinner />
          <div className="flex-1">
            <p className="font-outfit-bold text-[14px] text-ink">Matching you with a nearby rider…</p>
            <p className="font-outfit text-[11px] text-muted">This usually takes a few seconds</p>
          </div>
        </div>
      ) : null}

      {error && sheet === "none" ? <p role="alert" className="pt-3 font-outfit-semibold text-[12px] text-danger">{error}</p> : null}

      {finished ? (
        <button type="button" onClick={() => navigate("/ride", { replace: true })} className="pressable mt-4 w-full rounded-2xl bg-brand py-[13px] font-outfit-bold text-[13px] text-white">
          Book another rider
        </button>
      ) : (
        <div className="mt-4 flex gap-3">
          {matched ? (
            <button
              type="button"
              onClick={() => setSheet("contact")}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl border-[1.322px] border-border-brand bg-surface py-[13px]"
            >
              <span className="relative flex">
                <FiPhone size={16} color="#1B4332" />
                {unreadCount > 0 ? (
                  <span className="absolute -right-2 -top-2 flex size-4 items-center justify-center rounded-full bg-danger font-outfit-bold text-[9px] text-white">{unreadCount}</span>
                ) : null}
              </span>
              <span className="font-outfit-bold text-[13px] text-brand">Contact</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setSheet("cancel")}
            className="flex flex-1 items-center justify-center rounded-2xl border-[1.322px] border-danger/30 bg-white py-[13px] font-outfit-bold text-[13px] text-danger"
          >
            Cancel Ride
          </button>
        </div>
      )}

      <Sheet open={sheet === "contact" && !!rider} onClose={() => setSheet("none")} label="Contact your rider">
        {rider ? (
          <>
            <div className="flex items-center gap-3 pb-4">
              <span className="flex size-12 items-center justify-center rounded-full bg-surface text-[24px]" aria-hidden>
                🧑🏾
              </span>
              <div>
                <p className="font-outfit-bold text-[16px] text-ink">{rider.name}</p>
                <p className="font-outfit text-[12px] text-muted">
                  ~{etaRemaining} min away · {rider.plate}
                </p>
              </div>
            </div>
            <div className="flex gap-3 pb-4">
              <a href={`tel:${rider.phone}`} className="flex flex-1 flex-col items-center gap-1 rounded-2xl border-[1.322px] border-border-brand bg-surface py-3">
                <FiPhone size={16} color="#1B4332" />
                <span className="font-outfit-bold text-[13px] text-brand">Call Rider</span>
              </a>
              <a
                href={`https://wa.me/${rider.phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 flex-col items-center gap-1 rounded-2xl border-[1.322px] border-border-brand bg-surface py-3"
              >
                <FiMessageCircle size={16} color="#1B4332" />
                <span className="font-outfit-bold text-[13px] text-brand">WhatsApp</span>
              </a>
            </div>
            <button
              type="button"
              onClick={() => {
                setSheet("none");
                navigate(`/ride/${rideId}/chat`);
              }}
              className="mb-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#EEF1EF] py-3"
            >
              <FiMessageSquare size={16} color="#1B4332" />
              <span className="font-outfit-bold text-[13px] text-brand">Open Chat</span>
              {unreadCount > 0 ? <span className="ml-1 rounded-full bg-brand px-[7px] py-px font-outfit-bold text-[10px] text-white">{unreadCount} new</span> : null}
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleQuickSend();
              }}
              className="flex items-center gap-2 rounded-2xl border-[1.322px] border-border-brand bg-surface px-4 py-2"
            >
              <input
                className="min-w-0 flex-1 bg-transparent font-outfit text-[13px] text-ink outline-none"
                placeholder="Send a quick message to your rider…"
                aria-label="Message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                enterKeyHint="send"
              />
              <button type="submit" className="rounded-lg bg-brand px-4 py-2 font-outfit-bold text-[12px] text-white">
                Send
              </button>
            </form>
            {error ? <p className="pt-2 font-outfit-semibold text-[12px] text-danger">{error}</p> : null}
          </>
        ) : null}
      </Sheet>

      <Sheet open={sheet === "cancel"} onClose={() => setSheet("none")} label="Cancel this ride?">
        <p className="pb-2 text-center text-[36px]" aria-hidden>
          ⚠️
        </p>
        <h2 className="pb-2 text-center font-outfit-extrabold text-[18px] text-ink">Cancel this ride?</h2>
        <p className="pb-5 text-center font-outfit text-[13px] leading-[19px] text-muted">
          {matched && rider
            ? `${rider.name} is already on the way, so a ${formatCurrency(500, currency)} cancellation fee applies.`
            : "No rider has been assigned yet, so there's no cancellation fee."}
        </p>
        {error ? <p className="pb-3 text-center font-outfit-semibold text-[12px] text-danger">{error}</p> : null}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setSheet("none")}
            disabled={cancelling}
            className="flex-1 rounded-2xl border-[1.322px] border-border-brand bg-surface py-[13px] font-outfit-bold text-[14px] text-ink"
          >
            Keep Ride
          </button>
          <button
            type="button"
            onClick={handleConfirmCancel}
            disabled={cancelling}
            className="flex flex-1 items-center justify-center rounded-2xl bg-danger py-[13px] font-outfit-bold text-[14px] text-white"
          >
            {cancelling ? <Spinner size={16} color="#fff" /> : "Yes, Cancel"}
          </button>
        </div>
      </Sheet>
    </MapLayout>
  );
}
