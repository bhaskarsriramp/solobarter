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

/** How long a swap can run, in months. Each side picks its own length. */
export const DURATIONS = [1, 3, 6, 9, 12];

/**
 * Lengths a startup can give. Internal rule, never shown to founders: a swap must give
 * at least a month more than the startup's own free trial (with a 14-day trial, 1 month
 * is only ~16 extra days, so its shortest option becomes 3 months).
 */
export function durationsFor(startup) {
  const trial = Number(startup?.freeTrialDays) || 0;
  return DURATIONS.filter((m) => m * 30 >= trial + 30);
}

/** The value of a plan over `months`, rounded to whole units. */
export const planValue = (plan, months = 3) => (plan?.monthlyPrice ? Math.round(plan.monthlyPrice * months) : null);
