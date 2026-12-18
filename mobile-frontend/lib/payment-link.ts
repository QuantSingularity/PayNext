// Payment links carried by the QR codes the app creates and scans.
//
//   paynext://pay?to=<username>&amount=<number>&memo=<text>&ref=<request id>
//
// React Native's URL class does not implement searchParams, so the query string
// is parsed by hand.

export interface PaymentLink {
  recipient: string;
  amount?: number;
  memo?: string;
  ref?: string;
}

export function buildPaymentLink(link: PaymentLink): string {
  const parts = [`to=${encodeURIComponent(link.recipient)}`];
  if (link.amount !== undefined) parts.push(`amount=${link.amount}`);
  if (link.memo) parts.push(`memo=${encodeURIComponent(link.memo)}`);
  if (link.ref) parts.push(`ref=${encodeURIComponent(link.ref)}`);
  return `paynext://pay?${parts.join("&")}`;
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

function parseQuery(query: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const pair of query.split("&")) {
    if (!pair) continue;
    const index = pair.indexOf("=");
    const key = index < 0 ? pair : pair.slice(0, index);
    result[decode(key)] = index < 0 ? "" : decode(pair.slice(index + 1));
  }
  return result;
}

function positive(value: unknown): number | undefined {
  const n = typeof value === "number" ? value : parseFloat(String(value));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/**
 * Reads a scanned code. Returns null when it is not something the app can pay:
 * a PayNext link, an older link that carried a JSON "details" parameter, or a
 * plain username or e-mail address.
 */
export function parsePaymentLink(raw: string): PaymentLink | null {
  const data = (raw ?? "").trim();
  if (!data) return null;

  if (data.toLowerCase().startsWith("paynext://")) {
    const queryStart = data.indexOf("?");
    if (queryStart < 0) return null;
    const query = parseQuery(data.slice(queryStart + 1));

    if (query.details) {
      try {
        const d = JSON.parse(query.details);
        const recipient = String(d.recipient ?? d.userId ?? "").trim();
        if (!recipient) return null;
        return {
          recipient,
          amount: positive(d.amount),
          memo: d.memo || undefined,
        };
      } catch {
        return null;
      }
    }

    const recipient = (query.to ?? "").trim();
    if (!recipient) return null;
    return {
      recipient,
      amount: positive(query.amount),
      memo: query.memo || undefined,
      ref: query.ref || undefined,
    };
  }

  if (
    /\s/.test(data) ||
    data.includes("://") ||
    data.length < 3 ||
    data.length > 100
  ) {
    return null;
  }
  return { recipient: data };
}
