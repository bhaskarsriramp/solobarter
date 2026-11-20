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

/** How long a swap can run, in months. Both sides always give the same length. */
export const DURATIONS = [1, 3, 6, 9, 12];

/**
 * Lengths that are a fair barter for these two startups. A swap has to give at least a
 * month more than the longest free trial either one already offers: with a 14-day trial,
 * 1 month is only ~16 extra days, so the shortest option becomes 3 months.
 */
export function allowedDurations(a, b) {
  const trial = Math.max(Number(a?.freeTrialDays) || 0, Number(b?.freeTrialDays) || 0);
  const ok = DURATIONS.filter((m) => m * 30 >= trial + 30);
  let reason = null;
  if (ok.length < DURATIONS.length && trial > 0) {
    const who = (Number(a?.freeTrialDays) || 0) >= (Number(b?.freeTrialDays) || 0) ? a : b;
    reason = { name: who?.name || "", trialDays: trial };
  }
  return { durations: ok, reason };
}

/** The value of a plan over `months`, rounded to whole units. */
export const planValue = (plan, months = 3) => (plan?.monthlyPrice ? Math.round(plan.monthlyPrice * months) : null);
