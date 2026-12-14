// Who waitlist emails come from and which team inboxes hear about them.

// Always send from the verified doc2postdoc.com sender. There is deliberately no fallback to another
// sender: a different From domain would fail DMARC alignment and land in spam.
const DEFAULT_FROM = "Doc2Postdoc <hello@doc2postdoc.com>";

export function senderAddress(): string {
  const envFrom = (process.env.RESEND_FROM_EMAIL || "").trim();
  // Safety net: only the verified doc2postdoc.com domain may send. A stale value in the environment
  // (an old brand or domain) is ignored, because a different From domain would fail DMARC and land in junk.
  const usable = /@doc2postdoc\.com>?$/i.test(envFrom);
  if (envFrom && !usable) console.warn("RESEND_FROM_EMAIL is not a @doc2postdoc.com address; using the default sender instead.");
  return usable ? envFrom : DEFAULT_FROM;
}

export function teamRecipients(): string[] {
  return Array.from(new Set(["hello@doc2postdoc.com", process.env.WAITLIST_NOTIFY_EMAIL].filter(Boolean))) as string[];
}
