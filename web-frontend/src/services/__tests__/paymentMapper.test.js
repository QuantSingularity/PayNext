import {
  statusLabel,
  summarize,
  toCsv,
  toTransactions,
} from "../paymentMapper";

const NOW = new Date("2026-12-15T12:00:00");
const PAYMENTS = [
  {
    id: 1,
    amount: "40.50",
    paymentDate: "2026-12-10T09:00:00",
    status: "PENDING",
    recipient: "A",
    description: "x",
  },
  {
    id: 2,
    amount: 100,
    paymentDate: "2026-11-10T09:00:00",
    status: "PENDING",
    recipient: "B",
  },
  {
    id: 3,
    amount: 20000,
    paymentDate: "2026-12-12T09:00:00",
    status: "UNDER_REVIEW",
    recipient: "C",
  },
  {
    id: 4,
    amount: 5,
    paymentDate: "2026-12-13T09:00:00",
    status: "DECLINED",
    recipient: 'D "q"',
  },
];

describe("paymentMapper", () => {
  test("labels statuses", () => {
    expect(statusLabel("UNDER_REVIEW")).toBe("under review");
    expect(statusLabel("PENDING")).toBe("pending");
    expect(statusLabel(undefined)).toBe("unknown");
  });

  test("maps and sorts newest first", () => {
    const tx = toTransactions(PAYMENTS);
    expect(tx.map((t) => t.id)).toEqual([4, 3, 1, 2]);
    expect(tx.find((t) => t.id === 1).amount).toBe(40.5);
    expect(tx.find((t) => t.id === 2).description).toBe("Payment");
  });

  test("tolerates a non-array response", () => {
    expect(toTransactions(null)).toEqual([]);
  });

  test("summarises only accepted payments of the current month", () => {
    const stats = summarize(toTransactions(PAYMENTS), NOW);
    expect(stats.monthlySpending).toBe(40.5);
    expect(stats.heldForReview).toBe(1);
    expect(stats.pendingTransactions).toBe(2);
  });

  test("escapes quotes in CSV", () => {
    const csv = toCsv(toTransactions(PAYMENTS));
    expect(csv.split("\n")[0]).toBe(
      "id,date,recipient,description,amount,status",
    );
    expect(csv).toContain('"D ""q"""');
  });
});
