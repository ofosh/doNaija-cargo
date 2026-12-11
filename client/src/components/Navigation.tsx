import { useState, type ComponentType } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FiBell,
  FiBellOff,
  FiBox,
  FiCreditCard,
  FiHome,
  FiLogOut,
  FiMapPin,
  FiMenu,
  FiShoppingBag,
  FiTruck,
  FiUser,
} from "react-icons/fi";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";
import { useNotifications } from "../hooks/data";
import type { TranslationKey } from "../lib/i18n";
import { LogoMark, useIsWide } from "./primitives";
import { McIcon } from "./Icons";
import { Sheet } from "./Sheet";

type IconComp = ComponentType<{ size?: number; color?: string }>;

export const TABS: { path: string; labelKey: TranslationKey; menuKey: TranslationKey; Icon: IconComp | "moped" }[] = [
  { path: "/home", labelKey: "navHome", menuKey: "menuHome", Icon: FiHome },
  { path: "/ship", labelKey: "navShip", menuKey: "menuShipCargo", Icon: FiBox },
  { path: "/track", labelKey: "navTracking", menuKey: "menuTrackShipment", Icon: FiMapPin },
  { path: "/ride", labelKey: "navRiding", menuKey: "menuDispatchRiding", Icon: "moped" },
  { path: "/account", labelKey: "navAccount", menuKey: "menuAccount", Icon: FiUser },
];

function TabIcon({ Icon, size, color }: { Icon: IconComp | "moped"; size: number; color: string }) {
  return Icon === "moped" ? <McIcon name="moped" size={size} color={color} /> : <Icon size={size} color={color} />;
}

/** Icon per notification type, matching what the server sends. */
const TYPE_ICON: Record<string, IconComp> = {
  tracking: FiTruck,
  ride: FiMapPin,
  order: FiShoppingBag,
  wallet: FiCreditCard,
  haulage: FiTruck,
  general: FiBell,
};

export function NotificationsBell() {
  const { t } = useSettings();
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount: unread, markAllRead } = useNotifications();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative flex size-[34px] items-center justify-center rounded-xl hover:bg-surface"
        aria-label={unread > 0 ? `${t("notifications")} (${unread} unread)` : t("notifications")}
      >
        <FiBell size={22} color="#1B4332" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full border-2 border-white bg-brand font-outfit-bold text-[9px] text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} label={t("notifications")}>
        <div className="flex items-center justify-between pb-3">
          <h2 className="font-outfit-extrabold text-[16px] text-ink">{t("notifications")}</h2>
          {unread > 0 ? (
            <button type="button" onClick={() => void markAllRead()} className="font-outfit-bold text-[12px] text-brand">
              Mark all read
            </button>
          ) : null}
        </div>
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center py-8">
            <FiBellOff size={28} color="#8A9A92" />
            <p className="pt-3 font-outfit-semibold text-[13px] text-ink">No notifications yet</p>
            <p className="pt-1 text-center font-outfit text-[11.5px] text-muted">Updates about your shipments and rides will show up here.</p>
          </div>
        ) : (
          notifications.map((n) => {
            const Icon = TYPE_ICON[n.type] ?? FiBell;
            return (
              <div key={n.id} className="flex items-start gap-3 border-b-[0.661px] border-[rgba(27,67,50,0.07)] py-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[rgba(27,67,50,0.08)]">
                  <Icon size={17} color="#1B4332" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-[13px] text-ink ${n.read ? "font-outfit" : "font-outfit-semibold"}`}>{n.title}</p>
                  <p className="pt-px font-outfit text-[11.5px] text-muted">{n.body}</p>
                </div>
                <span className="shrink-0 font-outfit text-[10px] text-muted">{n.time}</span>
              </div>
            );
          })
        )}
      </Sheet>
    </>
  );
}

/** Phone-width header: menu, brand, bell. Desktop uses the top tab bar instead. */
export function AppHeader() {
  const isWide = useIsWide();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { t } = useSettings();
  const [menuOpen, setMenuOpen] = useState(false);

  if (isWide) return null;

  return (
    <header className="flex h-[55px] w-full items-center justify-between px-5">
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        className="flex size-[34px] items-center justify-center rounded-xl"
        aria-label="Open menu"
      >
        <FiMenu size={22} color="#1B4332" />
      </button>

      <div className="flex items-center gap-2">
        <LogoMark width={32} height={34} />
        <div className="leading-tight">
          <p className="font-outfit-medium text-[10px] tracking-[0.4px] text-navy">D.O NAIJA</p>
          <p className="font-outfit-extrabold text-[13px] tracking-[0.26px] text-brand">CARGO</p>
        </div>
      </div>

      <NotificationsBell />

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} label="Menu">
        <nav>
          {TABS.map((tab) => (
            <button
              key={tab.path}
              type="button"
              onClick={() => {
                setMenuOpen(false);
                navigate(tab.path);
              }}
              className="flex w-full items-center gap-3 border-b-[0.661px] border-[rgba(27,67,50,0.07)] py-[14px]"
            >
              <TabIcon Icon={tab.Icon} size={19} color="#1B4332" />
              <span className="font-outfit-semibold text-[14px] text-ink">{t(tab.menuKey)}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              void signOut();
            }}
            className="flex w-full items-center gap-3 pt-[14px]"
          >
            <FiLogOut size={19} color="#DC2626" />
            <span className="font-outfit-semibold text-[14px] text-danger">{t("logOut")}</span>
          </button>
        </nav>
      </Sheet>
    </header>
  );
}

/** Bottom tab bar on phones; a top navigation bar on desktop. */
export function TabBar() {
  const { t } = useSettings();
  const isWide = useIsWide();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Main"
      className={
        isWide
          ? "flex h-[68px] shrink-0 items-center gap-1 border-b border-border-brand bg-white px-8"
          : "flex shrink-0 border-t-[0.661px] border-border-brand bg-white pt-2 pb-[max(4px,env(safe-area-inset-bottom))]"
      }
    >
      {isWide ? (
        <div className="mr-auto flex items-center gap-2">
          <LogoMark width={34} height={36} />
          <span className="font-outfit-extrabold text-[16px] text-brand">D.O NAIJA CARGO</span>
        </div>
      ) : null}
      {TABS.map((tab) => {
        const focused = pathname === tab.path || pathname.startsWith(`${tab.path}/`);
        const color = focused ? "#1B4332" : "#697971";
        return (
          <button
            key={tab.path}
            type="button"
            onClick={() => navigate(tab.path)}
            aria-current={focused ? "page" : undefined}
            className={
              isWide
                ? `pressable flex items-center gap-1 rounded-xl px-2 py-1 hover:bg-surface ${focused ? "bg-[rgba(27,67,50,0.08)]" : ""}`
                : "pressable flex flex-1 flex-col items-center justify-center gap-1 py-1"
            }
          >
            <span className={`flex h-8 w-11 items-center justify-center rounded-[10px] ${focused && !isWide ? "bg-[rgba(27,67,50,0.08)]" : ""}`}>
              <TabIcon Icon={tab.Icon} size={22} color={color} />
            </span>
            <span
              className={`${isWide ? "text-[14px]" : "text-[10px]"} tracking-[0.1px] ${focused ? "font-outfit-bold text-brand" : "font-outfit-medium text-muted"}`}
            >
              {t(tab.labelKey)}
            </span>
          </button>
        );
      })}
      {isWide ? (
        <div className="ml-auto flex items-center gap-4">
          <NotificationsBell />
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-xl border border-border-brand px-4 py-2 font-outfit-semibold text-[13px] text-brand hover:bg-surface"
          >
            {t("logOut")}
          </button>
        </div>
      ) : null}
    </nav>
  );
}

const POINTS = [
  { Icon: FiBox, text: "Book cargo shipments and compare estimates" },
  { Icon: FiMapPin, text: "Track every shipment milestone" },
  { Icon: FiTruck, text: "Request dispatch riders and haulage" },
];

/** Brand half of the desktop sign-in and sign-up pages. */
export function AuthPanel() {
  return (
    <aside className="relative flex flex-1 flex-col justify-between overflow-hidden bg-brand p-14">
      <div className="absolute -right-24 -top-24 size-[420px] rounded-full bg-white/[0.05]" />
      <p className="relative font-outfit-extrabold text-[20px] text-white">D.O NAIJA CARGO</p>
      <div className="relative max-w-[520px]">
        <h2 className="font-outfit-extrabold text-[44px] leading-[52px] text-white">Fast, secure and reliable logistics.</h2>
        <ul className="flex flex-col gap-4 pt-8">
          {POINTS.map(({ Icon, text }) => (
            <li key={text} className="flex items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <Icon size={20} color="#fff" />
              </span>
              <span className="flex-1 font-outfit text-[16px] text-white/85">{text}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="relative font-outfit text-[12px] text-white/50">© D.O Naija Cargo</p>
    </aside>
  );
}
