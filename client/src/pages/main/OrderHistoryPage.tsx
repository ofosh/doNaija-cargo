import { useNavigate } from "react-router-dom";
import { formatCurrency } from "../../lib/currency";
import { useOrders, useShipments } from "../../hooks/data";
import { useSettings } from "../../context/SettingsContext";
import { BackHeader, Screen } from "../../components/primitives";
import { CardSkeleton, formatDate, ShipmentCardBody } from "../../components/ShipmentCard";

function EmptyCard({ text }: { text: string }) {
  return (
    <div className="mt-2 rounded-2xl border-[0.661px] border-[rgba(27,67,50,0.08)] bg-surface px-4 py-6">
      <p className="text-center font-outfit text-[13px] text-muted">{text}</p>
    </div>
  );
}

export function OrderHistoryPage() {
  const navigate = useNavigate();
  const { currency } = useSettings();
  const { orders, loading: ordersLoading } = useOrders();
  const { shipments, loading: shipmentsLoading } = useShipments();
  const delivered = shipments.filter((s) => s.status === "Delivered");

  return (
    <Screen>
      <BackHeader title="Order History" subtitle="Past cargo & shop deliveries" onBack={() => navigate(-1)} />

      <h2 className="pt-5 font-outfit-bold text-[12px] tracking-[0.48px] text-brand">SHOP ORDERS</h2>
      {ordersLoading ? (
        <div className="mt-2">
          <CardSkeleton lines={1} />
        </div>
      ) : orders.length === 0 ? (
        <EmptyCard text="No shop orders yet." />
      ) : (
        <div className="mt-2 flex flex-col gap-3">
          {orders.map((o) => (
            <article key={o.id} className="rounded-[18px] border-[1.322px] border-[rgba(27,67,50,0.08)] bg-white px-4 py-[15px]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-outfit-medium text-[11px] text-muted">{formatDate(o.createdAt)}</p>
                  <p className="pt-[2px] font-outfit-extrabold text-[13px] uppercase tracking-[0.26px] text-ink">#{o.id.slice(-8)}</p>
                </div>
                <span className="rounded-full bg-[rgba(27,67,50,0.09)] px-[10px] py-1 font-outfit-bold text-[10.5px] capitalize text-brand">{o.status}</span>
              </div>
              <ul className="mt-3 flex flex-col gap-1">
                {o.items.map((item) => (
                  <li key={item.productId} className="flex items-center gap-2">
                    <span className="text-[16px]" aria-hidden>
                      {item.emoji}
                    </span>
                    <span className="flex-1 truncate font-outfit text-[12.5px] text-body">
                      {item.name} <span className="text-muted">× {item.qty}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t-[0.661px] border-[rgba(27,67,50,0.08)] pt-3">
                <span className="font-outfit text-[12px] text-muted">Total</span>
                <span className="font-outfit-bold text-[14px] text-brand">{formatCurrency(o.total, currency)}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      <h2 className="pt-6 font-outfit-bold text-[12px] tracking-[0.48px] text-brand">DELIVERED SHIPMENTS</h2>
      {shipmentsLoading ? (
        <div className="mt-2">
          <CardSkeleton lines={1} />
        </div>
      ) : delivered.length === 0 ? (
        <EmptyCard text="No delivered shipments yet." />
      ) : (
        <div className="mt-2 flex flex-col gap-3">
          {delivered.map((s) => (
            <article key={s.id} className="rounded-[18px] border-[1.322px] border-[rgba(27,67,50,0.08)] bg-white px-4 py-[15px]">
              <ShipmentCardBody shipment={s} />
            </article>
          ))}
        </div>
      )}
    </Screen>
  );
}
