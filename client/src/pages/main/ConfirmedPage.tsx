import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { FiCheck, FiCopy } from "react-icons/fi";
import { Button } from "../../components/Button";

export function ConfirmedPage() {
  const navigate = useNavigate();
  const trackingRef = (useLocation().state as { trackingRef?: string } | null)?.trackingRef;
  const [copied, setCopied] = useState(false);

  if (!trackingRef) return <Navigate to="/ship" replace />;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trackingRef);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — the ref is still on screen */
    }
  };

  return (
    <div className="mx-auto flex w-full flex-1 flex-col items-center justify-center px-11 py-8 desk:max-w-[760px]">
      <div className="mb-6 flex size-[100px] items-center justify-center rounded-full bg-[rgba(27,67,50,0.08)]">
        <div className="flex size-[72px] items-center justify-center rounded-full bg-brand">
          <FiCheck size={32} color="#fff" />
        </div>
      </div>

      <h1 className="pb-2 text-center text-largeTitle font-outfit-extrabold text-ink">Booking Confirmed!</h1>
      <p className="pb-7 text-center text-body font-outfit text-muted">
        Your shipment has been booked successfully. A pickup agent will contact you within 24 hours.
      </p>

      <div className="mb-7 flex flex-col items-center rounded-2xl border-[0.661px] border-border-brand bg-[#EEF1EF] px-5 py-3">
        <span className="font-outfit-medium text-[11px] text-muted">TRACKING REFERENCE</span>
        <div className="flex items-center gap-2 pt-[3px]">
          <span className="font-outfit-extrabold text-[18px] tracking-[1.44px] text-brand">{trackingRef}</span>
          <button type="button" onClick={handleCopy} aria-label="Copy tracking reference" className="flex">
            {copied ? <FiCheck size={16} color="#1B4332" /> : <FiCopy size={16} color="#1B4332" />}
          </button>
        </div>
        <span aria-live="polite" className="pt-1 text-caption font-outfit-semibold text-brand">
          {copied ? "Copied!" : ""}
        </span>
      </div>

      <div className="flex w-full flex-col gap-3">
        <Button label="Track Shipment" onClick={() => navigate(`/track?ref=${encodeURIComponent(trackingRef)}`)} />
        <Button label="Back to Home" variant="white" onClick={() => navigate("/home")} />
      </div>
    </div>
  );
}
