/**
 * Paying with Razorpay: claim fees and the Lifetime deal.
 * Same flow as Clipo's buy dialog: ask our server for an order (it sets the price), pay in
 * Razorpay's window, then send Razorpay's signed answer back to be checked.
 */

/** "₹470" / "$5" / "$5.50": whole units, in the currency the server chose. */
export function money(amount, currency) {
  const n = Number(amount) || 0;
  if (currency === "INR") return `₹${Math.round(n).toLocaleString("en-IN")}`;
  return `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
}

/** The browser's guess at India, from its timezone. Only a hint: the server trusts the IP first. */
export function countryHint() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (/^Asia\/(Kolkata|Calcutta)$/i.test(tz)) return "IN";
  } catch {
    /* no Intl: no hint */
  }
  return "";
}

/** Razorpay's checkout script, loaded only when someone pays. */
function loadCheckout() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load the payment window. Check your connection and try again."));
    document.body.appendChild(s);
  });
}

async function post(path, body) {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Something went wrong. Please try again.");
    err.data = data;
    throw err;
  }
  return data;
}

/**
 * Pay for `body` ({ kind: "fee", giverId, planName, months } or { kind: "lifetime" }).
 * onDone(result) gets the server's answer after the payment is confirmed. onEnd() runs once the
 * window is gone, however it ended.
 */
export async function pay(body, { email, onDone, onError, onEnd }) {
  let order;
  try {
    await loadCheckout();
    order = await post("/api/billing/order", { ...body, country_hint: countryHint() || undefined });
  } catch (err) {
    onEnd?.();
    onError?.(err.message);
    return;
  }
  const rzp = new window.Razorpay({
    key: order.keyId,
    amount: order.amount,
    currency: order.currency,
    name: "SoloSaaS",
    description: order.label,
    image: `${window.location.origin}/logo-256.png`,
    order_id: order.orderId,
    prefill: email ? { email } : undefined,
    theme: { color: "#0A0A0A" },
    handler: async (resp) => {
      try {
        const result = await post("/api/billing/verify", {
          orderId: resp.razorpay_order_id,
          paymentId: resp.razorpay_payment_id,
          signature: resp.razorpay_signature,
        });
        onEnd?.();
        onDone?.(result);
      } catch (err) {
        // The money may have left their account. Don't say it failed; say what we know.
        onEnd?.();
        onError?.(`Your payment went through but we couldn't confirm it yet. Refresh in a minute. If nothing changed, write to hi@solosaas.co with payment id ${resp.razorpay_payment_id}.`);
      }
    },
    modal: {
      ondismiss: () => {
        onEnd?.();
        post("/api/billing/abandoned", { orderId: order.orderId }).catch(() => {});
      },
    },
  });
  // The window stays open so they can try another way to pay.
  rzp.on("payment.failed", () => onError?.("That payment didn't go through. Nothing was charged. You can try again."));
  rzp.open();
}
