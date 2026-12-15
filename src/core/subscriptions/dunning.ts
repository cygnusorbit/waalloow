import type { Mail } from "../email/send.ts";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Sent once when a renewal payment fails. Links to the signed-in page where the card is fixed. */
export const composePaymentFailedEmail = (args: { to: string; siteName: string; planUrl: string; graceUntil: Date; planName: string }): Mail => {
  const day = args.graceUntil.toISOString().slice(0, 10);
  return {
    to: args.to,
    subject: `Your ${args.siteName} payment did not go through`,
    text: `We could not take the payment for your ${args.planName} plan.\n\nYour plan keeps working until ${day}. Please update your payment method before then:\n${args.planUrl}\n`,
    html: `<p>We could not take the payment for your <strong>${esc(args.planName)}</strong> plan.</p><p>Your plan keeps working until <strong>${esc(day)}</strong>. <a href="${esc(args.planUrl)}">Update your payment method</a> before then.</p>`,
  };
};
