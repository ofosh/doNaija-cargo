import { useState, type ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { FiBox, FiChevronRight, FiClipboard, FiCreditCard, FiMail, FiPhone, FiSettings, FiUser } from "react-icons/fi";
import { authApi } from "../../api";
import { runTopUpFlow } from "../../api/wallet";
import { errorMessage } from "../../lib/api";
import { CURRENCIES, convertToNgn, formatCurrency } from "../../lib/currency";
import { useAuth } from "../../context/AuthContext";
import { useSettings } from "../../context/SettingsContext";
import { useRides, useShipments, useWallet } from "../../hooks/data";
import { AppHeader } from "../../components/Navigation";
import { McIcon } from "../../components/Icons";
import { TextField } from "../../components/TextField";
import { Button } from "../../components/Button";
import { Sheet } from "../../components/Sheet";

const ACTIVE_SHIPMENT_STATUSES = ["In Transit", "At Sorting Centre", "Out for Delivery", "Pending Pickup"];

const MENU: { to: string; Icon: ComponentType<{ size?: number; color?: string }>; title: string; desc: string }[] = [
  { to: "/home/shipments", Icon: FiClipboard, title: "My Shipments", desc: "View all active shipments" },
  { to: "/account/orders", Icon: FiBox, title: "Order History", desc: "Past cargo & shop deliveries" },
  { to: "/account/payment-methods", Icon: FiCreditCard, title: "Payment Methods", desc: "Cards, bank & wallet" },
  { to: "/account/settings", Icon: FiSettings, title: "Settings", desc: "App preferences & notifications" },
];

export function AccountPage() {
  const navigate = useNavigate();
  const { user, setUser, signOut } = useAuth();
  const { currency, t } = useSettings();
  const displayName = user?.fullName ?? "";
  const displayEmail = user?.email ?? "";
  const displayPhone = user?.phone ?? "";

  const [draft, setDraft] = useState({ name: displayName, email: displayEmail, phone: displayPhone });
  const [editOpen, setEditOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");

  const { wallet } = useWallet();
  const { shipments } = useShipments();
  const { rides } = useRides();
  const stats = [
    { label: "Shipments", value: String(shipments.length) },
    { label: "Dispatches", value: String(rides.length) },
    { label: "Pending", value: String(shipments.filter((s) => ACTIVE_SHIPMENT_STATUSES.includes(s.status)).length) },
  ];

  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [toppingUp, setToppingUp] = useState(false);
  const [topUpError, setTopUpError] = useState("");

  const openEdit = () => {
    setDraft({ name: displayName, email: displayEmail, phone: displayPhone });
    setProfileError("");
    setEditOpen(true);
  };

  const handleSaveProfile = async () => {
    setProfileError("");
    setSavingProfile(true);
    try {
      const { user: updated } = await authApi.updateProfile({ fullName: draft.name, email: draft.email, phone: draft.phone });
      setUser(updated);
      setEditOpen(false);
    } catch (err) {
      setProfileError(errorMessage(err, "Couldn't save your profile. Please try again."));
    } finally {
      setSavingProfile(false);
    }
  };

  const closeTopUp = () => {
    setTopUpOpen(false);
    setTopUpAmount("");
    setTopUpError("");
  };

  const handleTopUp = async () => {
    const entered = parseFloat(topUpAmount);
    if (!entered || entered <= 0) return;
    // The wallet always stores NGN — convert from the displayed currency.
    const amountNgn = Math.round(convertToNgn(entered, currency));
    setTopUpError("");
    setToppingUp(true);
    try {
      const outcome = await runTopUpFlow(amountNgn);
      if (outcome.status === "cancelled") {
        setTopUpError("Payment cancelled.");
        return;
      }
      // "pending" closes too: the webhook finishes the job and the balance updates live.
      closeTopUp();
    } catch (err) {
      setTopUpError(errorMessage(err, "Couldn't add funds. Please try again."));
    } finally {
      setToppingUp(false);
    }
  };

  return (
    <div className="mx-auto w-full desk:max-w-[1160px] desk:pt-6">
      <AppHeader />

      <div className="px-4 pb-6 pt-4 desk:flex desk:items-start desk:gap-5">
        <div className="desk:flex-1">
          <section className="flex flex-col gap-4 rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.08)] bg-[#EEF1EF] px-[18px] py-[22px]">
            <div className="flex items-center gap-4">
              <div className="flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.984px] border-brand bg-[#D4E3DA]">
                {user?.photoURL ? <img src={user.photoURL} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : <FiUser size={38} color="#1B4332" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-outfit-extrabold text-[18px] text-ink">{displayName || "···"}</p>
                <p className="truncate pt-[2px] font-outfit text-[12px] text-muted">{displayEmail || "···"}</p>
                {displayPhone ? <p className="font-outfit text-[12px] text-muted">{displayPhone}</p> : null}
              </div>
            </div>

            <button type="button" onClick={openEdit} className="pressable rounded-xl border-[1.984px] border-brand bg-white py-3 font-outfit-bold text-[13px] tracking-[0.52px] text-brand">
              Edit Profile
            </button>

            <div className="flex justify-between border-t-[0.661px] border-[rgba(27,67,50,0.1)] pt-[14px]">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col items-center">
                  <span className="font-outfit-extrabold text-[20px] text-brand">{s.value}</span>
                  <span className="font-outfit-medium text-[10px] text-muted">{s.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-[14px] overflow-hidden rounded-[20px] bg-gradient-to-br from-brand to-[#2D6A4F] px-5 py-[18px]">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <McIcon name="wallet-outline" size={20} color="#fff" />
                  <span className="font-outfit-semibold text-[12px] tracking-[0.72px] text-white/75">D.O NAIJA WALLET</span>
                </div>
                <p className="pt-[6px] font-outfit-black text-[26px] tracking-[-0.26px] text-white">{wallet ? formatCurrency(wallet.balance, currency) : "···"}</p>
                <p className="pt-1 font-outfit text-[11px] text-white/55">Available balance{wallet ? ` · ${wallet.walletId}` : ""}</p>
              </div>
              <button type="button" onClick={() => setTopUpOpen(true)} className="flex flex-col items-end gap-2">
                <span className="rounded-[10px] bg-white/15 px-[14px] py-[7px] font-outfit-bold text-[12px] text-white hover:bg-white/25">Top Up</span>
                <span className="font-outfit text-[10px] text-white/50">Tap to add funds</span>
              </button>
            </div>
          </section>
        </div>

        <div className="desk:flex-1">
          <nav className="mt-[14px] overflow-hidden rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.07)] bg-surface desk:mt-0">
            {MENU.map((item, i) => (
              <button
                key={item.to}
                type="button"
                onClick={() => navigate(item.to)}
                className={`flex w-full items-center gap-3 px-4 py-[14px] text-left hover:bg-[rgba(27,67,50,0.03)] ${i < MENU.length - 1 ? "border-b-[0.661px] border-[rgba(27,67,50,0.07)]" : ""}`}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[rgba(27,67,50,0.07)]">
                  <item.Icon size={22} color="#1B4332" />
                </span>
                <span className="flex-1">
                  <span className="block font-outfit-semibold text-[14px] text-ink">{item.title}</span>
                  <span className="block font-outfit text-[11.5px] text-muted">{item.desc}</span>
                </span>
                <FiChevronRight size={18} color="#9CA3AF" />
              </button>
            ))}
          </nav>

          <p className="py-4 text-center font-outfit text-[11px] text-[#CBD5CC]">D.O Naija Cargo v1.4.2</p>

          <button type="button" onClick={() => void signOut()} className="pressable w-full rounded-2xl bg-[#145028] py-[15px] text-headline font-outfit-semibold text-white shadow">
            {t("logOut")}
          </button>
        </div>
      </div>

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} label="Edit Profile" className="flex flex-col gap-3">
        <h2 className="font-outfit-extrabold text-[17px] text-ink">Edit Profile</h2>
        <TextField icon={<FiUser size={18} />} placeholder="Full name" value={draft.name} onChange={(v) => setDraft((p) => ({ ...p, name: v }))} autoComplete="name" />
        <TextField icon={<FiMail size={18} />} placeholder="Email" value={draft.email} onChange={(v) => setDraft((p) => ({ ...p, email: v }))} type="email" autoComplete="email" />
        <TextField icon={<FiPhone size={18} />} placeholder="Phone" value={draft.phone} onChange={(v) => setDraft((p) => ({ ...p, phone: v }))} type="tel" autoComplete="tel" />
        {profileError ? <p className="text-footnote font-outfit-semibold text-danger">{profileError}</p> : null}
        <div className="pt-2">
          <Button label="Save Changes" onClick={handleSaveProfile} loading={savingProfile} />
        </div>
      </Sheet>

      <Sheet open={topUpOpen} onClose={closeTopUp} label="Top Up Wallet" className="flex flex-col gap-3">
        <h2 className="font-outfit-extrabold text-[17px] text-ink">Top Up Wallet</h2>
        <p className="font-outfit text-[13px] text-muted">Current balance: {wallet ? formatCurrency(wallet.balance, currency) : "···"}</p>
        <TextField
          icon={<FiCreditCard size={18} />}
          placeholder={`Amount (${CURRENCIES[currency].symbol})`}
          value={topUpAmount}
          onChange={setTopUpAmount}
          inputMode="decimal"
          onEnter={handleTopUp}
        />
        {topUpError ? <p className="font-outfit-semibold text-[12px] text-danger">{topUpError}</p> : null}
        {toppingUp ? <p className="font-outfit text-[12px] text-muted">Complete the payment in the new tab, then come back here.</p> : null}
        <div className="pt-2">
          <Button label="Add Funds" onClick={handleTopUp} disabled={!topUpAmount.trim()} loading={toppingUp} />
        </div>
      </Sheet>
    </div>
  );
}
