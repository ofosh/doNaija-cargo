import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiCreditCard, FiShield, FiTrash2 } from "react-icons/fi";
import { formatCurrency } from "../../lib/currency";
import type { PaymentMethod } from "../../lib/types";
import { usePaymentMethods, useWallet } from "../../hooks/data";
import { useSettings } from "../../context/SettingsContext";
import { BackHeader, Screen } from "../../components/primitives";
import { McIcon } from "../../components/Icons";

/** Brand strip colour; app green for anything unfamiliar. */
function brandColor(brand: string): string {
  const b = brand.toLowerCase();
  if (b.includes("master")) return "#EB001B";
  if (b.includes("visa")) return "#1A1F71";
  if (b.includes("verve")) return "#00425F";
  return "#1B4332";
}

function brandLabel(brand: string): string {
  if (!brand || brand.toLowerCase() === "card") return "CARD";
  return brand.toUpperCase().slice(0, 10);
}

export function PaymentMethodsPage() {
  const navigate = useNavigate();
  const { wallet } = useWallet();
  const { currency } = useSettings();
  const { methods, loading, removeMethod } = usePaymentMethods();
  const [removing, setRemoving] = useState<string | null>(null);

  const handleRemove = async (method: PaymentMethod) => {
    setRemoving(method.id);
    try {
      await removeMethod(method.id);
    } finally {
      setRemoving(null);
    }
  };

  return (
    <Screen>
      <BackHeader title="Payment Methods" subtitle="Cards, bank & wallet" onBack={() => navigate(-1)} />

      <div className="mt-5 flex flex-col gap-3">
        <div className="flex items-center gap-3 rounded-2xl border-[1.322px] border-border-brand bg-surface px-4 py-[14px]">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[rgba(27,67,50,0.08)]">
            <McIcon name="wallet-outline" size={20} color="#1B4332" />
          </span>
          <div className="flex-1">
            <p className="font-outfit-semibold text-[14px] text-ink">D.O Naija Wallet</p>
            <p className="font-outfit text-[11.5px] text-muted">{wallet ? `${formatCurrency(wallet.balance, currency)} available · ${wallet.walletId}` : "···"}</p>
          </div>
        </div>

        {methods.map((method) => (
          <div key={method.id} className="flex items-center gap-3 rounded-2xl border-[1.322px] border-border-brand bg-white px-4 py-[14px]">
            <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg font-outfit-extrabold text-[9px] text-white" style={{ backgroundColor: brandColor(method.brand) }}>
              {brandLabel(method.brand)}
            </span>
            <div className="flex-1">
              <p className="font-outfit-semibold text-[14px] text-ink">•••• {method.last4}</p>
              <p className="font-outfit text-[11.5px] text-muted">
                {method.expMonth && method.expYear ? `Expires ${method.expMonth}/${method.expYear.slice(-2)}` : "Saved card"}
                {method.bank ? ` · ${method.bank}` : ""}
              </p>
            </div>
            <button type="button" onClick={() => void handleRemove(method)} disabled={removing === method.id} aria-label={`Remove card ending ${method.last4}`} className="flex pl-1">
              <FiTrash2 size={17} color={removing === method.id ? "#D1D5DB" : "#9CA3AF"} />
            </button>
          </div>
        ))}

        {!loading && methods.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border-[1.322px] border-dashed border-border-brand px-5 py-7">
            <FiCreditCard size={24} color="#8A9A92" />
            <p className="pt-3 font-outfit-semibold text-[13px] text-ink">No saved cards yet</p>
            <p className="pt-1 text-center font-outfit text-[11.5px] text-muted">
              Cards are saved automatically after you pay. Top up your wallet and choose “save card” on the payment page.
            </p>
          </div>
        ) : null}

        {/*
          Deliberately no "add card" form: card details are entered on the
          gateway's own page and only a token comes back. Collecting a card
          number here would put the whole app in PCI-DSS scope.
        */}
        <div className="flex items-start gap-2 rounded-2xl bg-[#EEF1EF] px-4 py-3">
          <FiShield size={15} color="#1B4332" className="mt-px shrink-0" />
          <p className="flex-1 font-outfit text-[11.5px] text-muted">Card details are handled by our payment provider and never stored in the app.</p>
        </div>
      </div>
    </Screen>
  );
}
