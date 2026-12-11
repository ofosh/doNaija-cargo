import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { FiCheck } from "react-icons/fi";
import { Button } from "../components/Button";

/**
 * Where the payment gateway (or the dev mock) returns the browser. It only
 * tells the original tab to verify — the server asks the gateway what really
 * happened, so nothing here can credit a wallet.
 */
export function PaymentCompletePage() {
  const [params] = useSearchParams();
  const isMock = params.get("mock") === "1";

  useEffect(() => {
    window.opener?.postMessage("dnc:payment-complete", window.location.origin);
  }, []);

  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <div className="mb-6 flex size-[100px] items-center justify-center rounded-full bg-[rgba(27,67,50,0.08)]">
        <div className="flex size-[72px] items-center justify-center rounded-full bg-brand">
          <FiCheck size={32} color="#fff" />
        </div>
      </div>
      <h1 className="pb-2 text-largeTitle font-outfit-extrabold text-ink">Payment received</h1>
      <p className="pb-2 text-body font-outfit text-muted">You can close this tab and return to D.O Naija Cargo — your wallet updates automatically.</p>
      {isMock ? (
        <p className="pb-6 text-footnote font-outfit-semibold text-[#B45309]">Development mode: no real payment was taken.</p>
      ) : (
        <div className="pb-6" />
      )}
      <div className="w-full max-w-[320px]">
        <Button label="Close this tab" onClick={() => window.close()} />
      </div>
    </div>
  );
}
