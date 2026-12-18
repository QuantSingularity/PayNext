// Status labels, summaries, change detection and export for payments.
// Kept free of React and native modules so it can be unit tested.

import type { Transaction, TransactionStatus } from "./api-client";

export const STATUS_LABELS: Record<TransactionStatus, string> = {
  pending: "Pending",
  under_review: "Under review",
  declined: "Declined",
};

export interface StatusChange {
  transaction: Transaction;
  from: TransactionStatus;
  to: TransactionStatus;
}

/** Payments whose status differs from the last recorded one. New ones are ignored. */
export function diffStatuses(
  previous: Record<string, TransactionStatus>,
  current: Transaction[],
): StatusChange[] {
  const changes: StatusChange[] = [];
  for (const transaction of current) {
    const from = previous[transaction.id];
    if (from && from !== transaction.status) {
      changes.push({ transaction, from, to: transaction.status });
    }
  }
  return changes;
}

export function statusMap(
  transactions: Transaction[],
): Record<string, TransactionStatus> {
  const map: Record<string, TransactionStatus> = {};
  for (const t of transactions) map[t.id] = t.status;
  return map;
}

export interface Summary {
  totalSent: number;
  monthSpending: number;
  heldForReview: number;
  declined: number;
  count: number;
}

export function summarize(
  transactions: Transaction[],
  now = new Date(),
): Summary {
  const accepted = transactions.filter((t) => t.status === "pending");
  const sameMonth = (iso: string) => {
    const d = new Date(iso);
    return (
      d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    );
  };
  return {
    totalSent: accepted.reduce((s, t) => s + t.amount, 0),
    monthSpending: accepted
      .filter((t) => sameMonth(t.date))
      .reduce((s, t) => s + t.amount, 0),
    heldForReview: transactions.filter((t) => t.status === "under_review")
      .length,
    declined: transactions.filter((t) => t.status === "declined").length,
    count: transactions.length,
  };
}

export function toCsv(transactions: Transaction[]): string {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = [
    "id",
    "date",
    "recipient",
    "description",
    "category",
    "amount",
    "status",
  ];
  const rows = transactions.map((t) =>
    [t.id, t.date, t.recipient, t.description, t.category, t.amount, t.status]
      .map(cell)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}
