import MdiIcon from "@mdi/react";
import {
  mdiDumpTruck,
  mdiMoped,
  mdiPackageVariantClosed,
  mdiRickshaw,
  mdiTruckFlatbed,
  mdiTruckTrailer,
  mdiVanUtility,
  mdiWalletOutline,
} from "@mdi/js";

/** MaterialCommunityIcons used by the original app, at matching pixel sizes. */
const PATHS = {
  moped: mdiMoped,
  rickshaw: mdiRickshaw,
  "van-utility": mdiVanUtility,
  "truck-flatbed": mdiTruckFlatbed,
  "dump-truck": mdiDumpTruck,
  "package-variant-closed": mdiPackageVariantClosed,
  "truck-trailer": mdiTruckTrailer,
  "wallet-outline": mdiWalletOutline,
} as const;

export type McIconName = keyof typeof PATHS;

export function McIcon({ name, size = 24, color = "currentColor" }: { name: McIconName; size?: number; color?: string }) {
  return <MdiIcon path={PATHS[name]} size={`${size}px`} color={color} aria-hidden />;
}
