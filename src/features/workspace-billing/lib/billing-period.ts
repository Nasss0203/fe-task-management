import type { BillingInterval } from "@/entities/billing/model/billing.types";

export function addBillingPeriod(from: Date, interval: BillingInterval): Date {
	const result = new Date(from);
	const originalDay = result.getUTCDate();

	result.setUTCDate(1);
	result.setUTCMonth(result.getUTCMonth() + (interval === "MONTHLY" ? 1 : 12));

	const lastDayOfTargetMonth = new Date(
		Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
	).getUTCDate();
	result.setUTCDate(Math.min(originalDay, lastDayOfTargetMonth));

	return result;
}
