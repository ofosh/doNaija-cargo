import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiCheck, FiPlus, FiSearch, FiShoppingCart, FiStar, FiX } from "react-icons/fi";
import { shopApi } from "../../api";
import { errorMessage } from "../../lib/api";
import { formatCurrency } from "../../lib/currency";
import type { Product } from "../../lib/types";
import { useCart, useProducts } from "../../hooks/data";
import { useSettings } from "../../context/SettingsContext";
import { BackButton, Screen } from "../../components/primitives";
import { TextField } from "../../components/TextField";
import { Button } from "../../components/Button";
import { Sheet } from "../../components/Sheet";

const CATEGORIES = ["All", "Electronics", "Fashion", "Food", "Home", "Books", "Beauty"];

const CATEGORY_BG: Record<string, string> = {
  Electronics: "bg-[rgba(30,58,95,0.09)]",
  Fashion: "bg-[rgba(27,67,50,0.09)]",
  Food: "bg-[rgba(124,45,18,0.09)]",
  Home: "bg-[rgba(55,65,81,0.09)]",
  Books: "bg-[rgba(146,64,14,0.09)]",
  Beauty: "bg-[rgba(91,33,182,0.09)]",
};

const BADGE_COLOR: Record<string, string> = {
  "Top Seller": "bg-brand",
  New: "bg-navy",
  Sale: "bg-[#dc2626]",
  Popular: "bg-brand",
};

function ProductCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-[18px] border-[1.322px] border-[rgba(27,67,50,0.07)] bg-white" aria-hidden>
      <div className="h-[110px] bg-surface" />
      <div className="flex flex-col gap-2 px-3 pb-3 pt-[10px]">
        <div className="h-[13px] w-3/4 rounded-full bg-surface" />
        <div className="h-[10px] w-1/2 rounded-full bg-surface" />
        <div className="h-5 w-2/3 rounded-full bg-surface" />
      </div>
    </div>
  );
}

export function ShopPage() {
  const navigate = useNavigate();
  const { currency } = useSettings();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [cartOpen, setCartOpen] = useState(false);
  const [checkedOut, setCheckedOut] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [adding, setAdding] = useState<string | null>(null);
  const { products, loading: productsLoading } = useProducts();
  const cart = useCart();

  const cartProducts = cart.items
    .map((item) => ({ item, product: products.find((p) => p.id === item.productId) }))
    .filter((entry): entry is { item: (typeof cart.items)[number]; product: Product } => !!entry.product);
  const cartTotal = cartProducts.reduce((sum, { item, product }) => sum + product.price * item.qty, 0);

  const closeCart = () => {
    setCartOpen(false);
    setCheckedOut(false);
    setCheckoutError("");
  };

  const handleCheckout = async () => {
    setCheckoutError("");
    setCheckingOut(true);
    try {
      await shopApi.placeOrder();
      setCheckedOut(true);
    } catch (err) {
      setCheckoutError(errorMessage(err, "Couldn't place this order. Please try again."));
    } finally {
      setCheckingOut(false);
    }
  };

  const handleAdd = async (productId: string) => {
    setAdding(productId);
    try {
      await cart.addToCart(productId);
    } finally {
      setAdding(null);
    }
  };

  const filtered = products.filter((p) => {
    const matchesCategory = category === "All" || p.category === category;
    const matchesSearch = !search.trim() || p.name.toLowerCase().includes(search.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <Screen wide>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BackButton onClick={() => navigate(-1)} />
          <div>
            <h1 className="text-title font-outfit-bold text-ink">Shop</h1>
            <p className="text-footnote font-outfit text-muted">Order goods, we deliver them</p>
          </div>
        </div>
        <button type="button" onClick={() => setCartOpen(true)} className="relative flex p-1" aria-label={`Cart, ${cart.count} items`}>
          <FiShoppingCart size={22} color="#111827" />
          {cart.count > 0 ? (
            <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full border-2 border-white bg-brand font-outfit-bold text-[9px] text-white">
              {cart.count}
            </span>
          ) : null}
        </button>
      </div>

      <div className="pt-4">
        <TextField icon={<FiSearch size={18} />} placeholder="Search products…" value={search} onChange={setSearch} type="search" />
      </div>

      <div className="mt-4 flex items-center justify-between overflow-hidden rounded-2xl bg-brand px-[18px] py-4">
        <div className="w-[180px] desk:w-auto">
          <p className="font-outfit-semibold text-[11px] tracking-[0.66px] text-white/65">FREE DELIVERY</p>
          <p className="pt-1 font-outfit-extrabold text-[16px] text-white">On orders over {formatCurrency(10000, currency)}</p>
          <p className="pt-1 font-outfit text-[11px] text-white/60">Delivered in 24–48 hours</p>
        </div>
        <span className="text-[40px]" aria-hidden>
          🚚
        </span>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pt-4" role="tablist" aria-label="Categories">
        {CATEGORIES.map((c) => {
          const active = category === c;
          return (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(c)}
              className={`shrink-0 rounded-full px-4 py-[7px] font-outfit-semibold text-[12px] ${active ? "bg-brand text-white" : "bg-surface text-muted"}`}
            >
              {c}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h2 className="font-outfit-bold text-[13px] text-ink">Featured Products</h2>
        <span className="font-outfit text-[11px] text-muted">{filtered.length} items</span>
      </div>

      {productsLoading ? (
        <div className="mt-3 grid grid-cols-2 gap-3 desk:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <>
          {filtered.length === 0 ? <p className="pt-8 text-center font-outfit text-[13px] text-muted">No products match your search.</p> : null}
          <div className="mt-3 grid grid-cols-2 gap-3 desk:grid-cols-4">
            {filtered.map((p) => (
              <article key={p.id} className="overflow-hidden rounded-[18px] border-[1.322px] border-[rgba(27,67,50,0.07)] bg-white">
                <div className={`relative flex h-[110px] items-center justify-center ${CATEGORY_BG[p.category] ?? "bg-surface"}`}>
                  <span className="text-[48px]" aria-hidden>
                    {p.emoji}
                  </span>
                  {p.badge ? (
                    <span className={`absolute left-2 top-2 rounded-md px-[7px] py-[2px] font-outfit-bold text-[9px] tracking-[0.36px] text-white ${BADGE_COLOR[p.badge] ?? "bg-brand"}`}>
                      {p.badge}
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col gap-1 px-3 pb-3 pt-[10px]">
                  <h3 className="truncate font-outfit-bold text-[12.5px] text-ink">{p.name}</h3>
                  <div className="flex items-center gap-1">
                    <FiStar size={11} color="#F59E0B" fill="#F59E0B" />
                    <span className="font-outfit-semibold text-[10.5px] text-body">{p.rating}</span>
                    <span className="font-outfit text-[10px] text-muted">({p.ratingCount})</span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="font-outfit-extrabold text-[14px] text-brand">{formatCurrency(p.price, currency)}</span>
                    <button
                      type="button"
                      onClick={() => void handleAdd(p.id)}
                      disabled={adding === p.id}
                      className="pressable flex size-[30px] items-center justify-center rounded-full bg-brand disabled:opacity-60"
                      aria-label={`Add ${p.name} to cart`}
                    >
                      <FiPlus size={14} color="#fff" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <Sheet open={cartOpen} onClose={closeCart} label="Your Cart">
        {checkedOut ? (
          <div className="flex flex-col items-center py-2">
            <div className="mb-3 flex size-14 items-center justify-center rounded-full bg-[rgba(27,67,50,0.08)]">
              <FiCheck size={24} color="#1B4332" />
            </div>
            <h2 className="pb-1 font-outfit-extrabold text-[17px] text-ink">Order Placed!</h2>
            <p className="pb-5 text-center font-outfit text-[13px] text-muted">Your order is on its way. Track it anytime from Order History.</p>
            <Button label="Done" onClick={closeCart} />
          </div>
        ) : (
          <>
            <h2 className="pb-4 font-outfit-extrabold text-[17px] text-ink">Your Cart</h2>
            {cartProducts.length === 0 ? (
              <p className="pb-4 font-outfit text-[13px] text-muted">Your cart is empty. Add something from the Shop.</p>
            ) : (
              <>
                {cartProducts.map(({ item, product }) => (
                  <div key={product.id} className="flex items-center justify-between gap-2 border-b-[0.661px] border-[rgba(27,67,50,0.07)] py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-[20px] ${CATEGORY_BG[product.category] ?? "bg-surface"}`} aria-hidden>
                        {product.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-outfit-semibold text-[13px] text-ink">{product.name}</p>
                        <p className="font-outfit text-[11px] text-muted">
                          Qty {item.qty} · {formatCurrency(product.price, currency)} each
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-outfit-bold text-[13px] text-brand">{formatCurrency(product.price * item.qty, currency)}</span>
                      <button type="button" onClick={() => void cart.removeFromCart(product.id)} aria-label={`Remove ${product.name}`} className="flex">
                        <FiX size={16} color="#9CA3AF" />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-4">
                  <span className="font-outfit-bold text-[15px] text-ink">Total</span>
                  <span className="font-outfit-black text-[20px] text-brand">{formatCurrency(cartTotal, currency)}</span>
                </div>
                {checkoutError ? <p className="pt-3 text-center font-outfit-semibold text-[12px] text-danger">{checkoutError}</p> : null}
                <div className="pt-4">
                  <Button label="Checkout" onClick={handleCheckout} loading={checkingOut} />
                </div>
              </>
            )}
          </>
        )}
      </Sheet>
    </Screen>
  );
}
