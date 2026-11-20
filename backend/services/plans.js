/**
 * Plans a startup can offer in a swap: its real paid plans read from its site.
 * Free plans are left out (nothing to swap). If the site listed no plan table but we
 * know a monthly price, that single plan is used. Returns [] when no price is known.
 */
export function swapPlans(startup) {
  const plans = (startup?.plans || [])
    .filter((p) => p?.name && Number(p.monthlyPrice) > 0)
    .map((p) => ({
      name: p.name,
      price: p.price || "",
      period: p.period || "month",
      monthlyPrice: Number(p.monthlyPrice),
      currency: p.currency || "USD",
      highlighted: !!p.highlighted,
      features: (p.features || []).filter(Boolean),
    }))
    .sort((a, b) => a.monthlyPrice - b.monthlyPrice);

  if (!plans.length && Number(startup?.proPrice?.monthly) > 0) {
    plans.push({
      name: startup.proPrice.planName || "Pro",
      price: "",
      period: "month",
      monthlyPrice: Number(startup.proPrice.monthly),
      currency: startup.proPrice.currency || "USD",
      highlighted: false,
      features: [],
    });
  }
  return plans;
}

/** The 90-day value of a plan, rounded to whole units. */
export const planValue = (plan) => (plan?.monthlyPrice ? Math.round(plan.monthlyPrice * 3) : null);
