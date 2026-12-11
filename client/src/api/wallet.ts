import { api, ApiError } from "../lib/api";

export type TopUpOutcome =
  | { status: "credited"; balance: number }
  | { status: "cancelled" }
  | { status: "pending"; reference: string };

/** Resolves once the user leaves this tab and then comes back to it. */
function returnedToApp(): Promise<void> {
  return new Promise((resolve) => {
    let left = false;
    const onChange = () => {
      if (document.visibilityState === "hidden") left = true;
      else if (left) {
        document.removeEventListener("visibilitychange", onChange);
        window.removeEventListener("message", onMessage);
        resolve();
      }
    };
    // The /payment/complete page posts this when it's opened by us.
    const onMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.data === "dnc:payment-complete") {
        document.removeEventListener("visibilitychange", onChange);
        window.removeEventListener("message", onMessage);
        resolve();
      }
    };
    document.addEventListener("visibilitychange", onChange);
    window.addEventListener("message", onMessage);
  });
}

/**
 * The whole top-up journey: initialize, send the user to the gateway in a new
 * tab, then verify when they come back.
 *
 * It never tells the backend the payment succeeded — it passes a reference
 * and the server asks the gateway. The webhook may already have credited the
 * wallet; crediting is idempotent, and the balance updates live either way.
 */
export async function runTopUpFlow(amountNgn: number): Promise<TopUpOutcome> {
  // Browsers block windows opened after a network call, so open the tab
  // while still inside the click, then point it at the gateway.
  const tab = window.open("", "_blank");
  if (!tab) throw new Error("Your browser blocked the payment window. Allow popups and try again.");

  let started: { reference: string; authorizationUrl: string };
  try {
    started = await api("/wallet/topups", { body: { amount: amountNgn } });
  } catch (error) {
    tab.close();
    throw error;
  }

  // Don't hand a third-party page a handle to this tab. The same-origin mock
  // page keeps it so it can signal completion; otherwise we rely on the user
  // switching back to this tab.
  if (!started.authorizationUrl.startsWith(window.location.origin)) tab.opener = null;
  tab.location.href = started.authorizationUrl;
  await returnedToApp();

  try {
    const { balance } = await api<{ balance: number }>(`/wallet/topups/${encodeURIComponent(started.reference)}/verify`, {
      body: {},
    });
    return { status: "credited", balance };
  } catch (error) {
    // "unavailable" = gateway still processing. The webhook will finish it.
    if (error instanceof ApiError && error.code === "unavailable") {
      return { status: "pending", reference: started.reference };
    }
    throw error;
  }
}
