export type FaqItem = { question: string; answer: string };

/**
 * The questions under the prices on /pricing. Every number and name comes from a setting (price, free tries, retention, contact email),
 * so the text never says something the Master has since changed. A question that has nothing true to say is left out.
 */
export const pricingFaq = (input: { price: string; freeTries: number; retentionDays: number; contactEmail: string }): FaqItem[] => {
  const items: FaqItem[] = [
    { question: "What does a backdrop cost?", answer: `One backdrop costs ${input.price}, paid once. Free samples cost nothing.` },
    { question: "What can I try for free?", answer: `You can make up to ${input.freeTries} watermarked samples a day, to check the look before you buy.` },
    { question: "What do I get when I pay?", answer: "A clean 1920\u00d71080 JPG with no watermark, in a normal and a mirror-corrected version, with setup guides for Zoom, Teams and Meet." },
    { question: "Do I need a subscription?", answer: "No. One backdrop is a single payment. Plans and credits are optional extras." },
    { question: "Which video call apps can I use it with?", answer: "Any app that lets you choose your own background picture, such as Zoom, Teams, Meet, Webex and Slack." },
  ];
  if (input.retentionDays > 0) items.push({ question: "How long are my backdrops kept?", answer: `We keep them for ${input.retentionDays} days.` });
  items.push({
    question: "What if something is wrong with my order?",
    answer: input.contactEmail ? `Write to ${input.contactEmail} and we will put it right or refund it.` : "Contact us and we will put it right or refund it.",
  });
  return items;
};
