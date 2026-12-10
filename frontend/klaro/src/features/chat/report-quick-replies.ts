type Action =
  | { kind: "send"; label: string; text: string }
  | { kind: "compose"; label: string };

const payments: Action[] = [
  { kind: "send", label: "I already paid", text: "I already sent the payment." },
  { kind: "send", label: "I haven’t paid", text: "I haven’t sent any money yet." },
];

const platforms: Action[] = [
  { kind: "send", label: "Facebook Marketplace", text: "It happened on Facebook Marketplace." },
  { kind: "send", label: "Messenger", text: "It happened on Facebook Messenger." },
  { kind: "compose", label: "Another platform" },
];

export function reportQuickReplies(reply: string, recentUserMessages: readonly string[]): Action[] {
  const reportRequest = /\b(?:report (?:this|that|it|(?:a|the) (?:scam|incident))|(?:file|submit|make|draft) (?:a |the |this )?(?:klaro )?report|i[- ]?report|mag[- ]?report)\b/i;
  if (!recentUserMessages.some((message) => reportRequest.test(message))) return [];

  const actions: Action[] = [];
  const text = reply.toLowerCase().replace(/[*_`]/g, "");
  const questions = text.match(/[^.?!\n]+\?/g)?.join(" ") ?? "";
  if (/did you (?:already )?(?:send|pay|transfer)|have you (?:already )?(?:sent|paid|transferred)|nakapagbayad|nakapagpadala/.test(questions)) {
    actions.push(...payments);
  } else if (/which (?:gcash |payment |recipient |mobile )*number|(?:gcash|recipient|payment) number|anong (?:gcash |mobile )*(?:number|numero)/.test(questions)) {
    actions.push(
      { kind: "compose", label: "Enter recipient number" },
      { kind: "send", label: "I don’t have the number", text: "I don’t have the recipient’s number." },
    );
  } else if (/what (?:app|platform|site)|which (?:app|platform|site)|where did (?:it|this) happen|saan (?:ito |ba )?nangyari|anong (?:app|platform)/.test(questions)) {
    actions.push(...platforms.slice(0, 3 - actions.length));
  }
  return actions;
}
