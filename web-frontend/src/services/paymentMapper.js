// Converts backend payment records into the shape the pages display, and
// derives dashboard figures from them. Kept free of React for easy testing.

const STATUS_LABELS = {
  PENDING: "pending",
  UNDER_REVIEW: "under review",
  DECLINED: "declined",
};

export const statusLabel = (status) =>
  STATUS_LABELS[status] || String(status || "unknown").toLowerCase();

export const toTransaction = (payment) => ({
  id: payment.id,
  // The backend records payments made by the user, so every entry is outgoing.
  type: "outgoing",
  amount: Number(payment.amount) || 0,
  date: payment.paymentDate,
  description: payment.description || "Payment",
  recipient: payment.recipient || "Unknown recipient",
  status: statusLabel(payment.status),
  rawStatus: payment.status,
  category: payment.category || null,
});

export const toTransactions = (payments) =>
  (Array.isArray(payments) ? payments : [])
    .map(toTransaction)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

/** Figures shown in the dashboard "Quick Stats" card. */
export const summarize = (transactions, now = new Date()) => {
  const sameMonth = (d) => {
    const date = new Date(d);
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth()
    );
  };
  const accepted = (t) => t.rawStatus === "PENDING";
  return {
    monthlySpending: transactions
      .filter((t) => accepted(t) && sameMonth(t.date))
      .reduce((sum, t) => sum + t.amount, 0),
    heldForReview: transactions.filter((t) => t.rawStatus === "UNDER_REVIEW")
      .length,
    pendingTransactions: transactions.filter(accepted).length,
  };
};

export const toCsv = (transactions) => {
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["id", "date", "recipient", "description", "amount", "status"];
  const rows = transactions.map((t) =>
    [t.id, t.date, t.recipient, t.description, t.amount, t.status]
      .map(escape)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
};
