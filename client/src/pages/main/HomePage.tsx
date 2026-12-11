import type { ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowRight, FiBox, FiClipboard, FiMapPin, FiShoppingBag, FiTruck } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { useSettings } from "../../context/SettingsContext";
import type { TranslationKey } from "../../lib/i18n";
import { AppHeader } from "../../components/Navigation";
import { McIcon } from "../../components/Icons";
import { WireframeBox } from "../../components/illustrations";
import deliveryRider from "../../assets/delivery-rider.jpg";

const GRID_ITEMS: { to: string; Icon: ComponentType<{ size?: number; color?: string }> | "moped"; titleKey: TranslationKey; descKey: TranslationKey }[] = [
  { to: "/ship", Icon: FiBox, titleKey: "shipCargoTitle", descKey: "shipCargoDesc" },
  { to: "/track", Icon: FiMapPin, titleKey: "trackShipmentTitle", descKey: "trackShipmentDesc" },
  { to: "/home/shipments", Icon: FiClipboard, titleKey: "myShipmentsTitle", descKey: "myShipmentsDesc" },
  { to: "/ride", Icon: "moped", titleKey: "dispatchRidingTitle", descKey: "dispatchRidingDesc" },
  { to: "/home/haulage", Icon: FiTruck, titleKey: "haulageTitle", descKey: "haulageDesc" },
  { to: "/home/shop", Icon: FiShoppingBag, titleKey: "shopTitle", descKey: "shopDesc" },
];

export function HomePage() {
  const { t } = useSettings();
  const { user } = useAuth();
  const navigate = useNavigate();
  const firstName = user?.fullName?.trim().split(/\s+/)[0] ?? "";

  return (
    <div className="mx-auto w-full desk:max-w-[1160px] desk:pt-6">
      <AppHeader />
      <div className="px-4 pb-6 pt-2">
        <section className="relative overflow-hidden rounded-[20px] bg-brand px-6 py-5 desk:px-10 desk:py-12">
          <div className="absolute -right-5 -top-5 size-[180px] rounded-full bg-white/[0.04]" />
          <p className="relative text-subhead font-outfit text-white/70">
            {t("welcomeBack")}
            {firstName ? ` ${firstName}` : ""}
          </p>
          <h1 className="relative pt-1 text-largeTitle font-outfit-extrabold text-white">{t("welcome")}</h1>
          <div className="absolute right-6 top-5">
            <WireframeBox />
          </div>
        </section>

        <div className="mt-4 grid grid-cols-2 gap-3 desk:grid-cols-3">
          {GRID_ITEMS.map((item) => (
            <button
              key={item.to}
              type="button"
              onClick={() => navigate(item.to)}
              className="pressable flex flex-col justify-center rounded-[18px] border-[0.661px] border-[rgba(27,67,50,0.06)] bg-surface px-4 py-4 text-left transition-colors hover:border-brand desk:px-6 desk:py-7"
            >
              {item.Icon === "moped" ? <McIcon name="moped" size={24} color="#1B4332" /> : <item.Icon size={24} color="#1B4332" />}
              <span className="pt-3 text-headline font-outfit-semibold text-ink">{t(item.titleKey)}</span>
              <span className="pt-1 text-footnote font-outfit text-muted">{t(item.descKey)}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => navigate("/ride")}
          className="pressable relative mt-4 flex h-[130px] w-full overflow-hidden rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.07)] bg-[#EEF1EF] text-left"
        >
          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <p className="whitespace-pre-line text-title font-outfit-bold text-ink">{t("dispatchPromoTitle")}</p>
              <p className="w-[150px] pt-1 text-footnote font-outfit text-muted desk:w-[340px]">{t("dispatchPromoDesc")}</p>
            </div>
          </div>
          <div className="w-[155px] overflow-hidden desk:w-[420px]">
            <img src={deliveryRider} alt="" className="h-full w-full object-cover" />
          </div>
          <span className="absolute right-4 top-[77px] flex size-[38px] items-center justify-center rounded-full bg-white shadow">
            <FiArrowRight size={18} color="#1B4332" />
          </span>
        </button>
      </div>
    </div>
  );
}
