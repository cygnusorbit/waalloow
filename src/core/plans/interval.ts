/** How a plan is billed. "one_time" is shown as Single Payment: it is paid once and has no renewal. */
export type PlanInterval = "month" | "year" | "one_time";
export const PLAN_INTERVALS: readonly PlanInterval[] = ["month", "year", "one_time"];

/** The name shown for how a plan is billed. */
export const intervalName = (i: string): string => (i === "year" ? "Yearly" : i === "one_time" ? "Single Payment" : "Monthly");

/** The words after a price: "per month", "per year" or "once". */
export const intervalPer = (i: string): string => (i === "one_time" ? "once" : `per ${i}`);

/** Reads the Billed choice from a form. Anything unknown is monthly. */
export const parseInterval = (v: unknown): PlanInterval => PLAN_INTERVALS.find((i) => i === v) ?? "month";
