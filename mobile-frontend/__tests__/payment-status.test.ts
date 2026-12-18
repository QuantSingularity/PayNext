import type { Transaction } from "../lib/api-client";
import {
  diffStatuses,
  statusMap,
  summarize,
  toCsv,
} from "../lib/payment-status";

const tx = (over: Partial<Transaction>): Transaction => ({
  id: "1",
  amount: 10,
  date: "2026-06-10T12:00:00",
  description: "Payment",
  recipient: "sam",
  status: "pending",
  category: null,
  ...over,
});

describe("payment status helpers", () => {
  it("detects status changes and ignores new payments", () => {
    const before = statusMap([
      tx({ id: "1", status: "under_review" }),
      tx({ id: "2" }),
    ]);
    const now = [
      tx({ id: "1", status: "declined" }),
      tx({ id: "2" }),
      tx({ id: "3", status: "under_review" }),
    ];
    const changes = diffStatuses(before, now);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ from: "under_review", to: "declined" });
    expect(changes[0].transaction.id).toBe("1");
  });

  it("summarises accepted, held and declined payments", () => {
    const list = [
      tx({ id: "1", amount: 100 }),
      tx({ id: "2", amount: 50, date: "2026-05-02T12:00:00" }),
      tx({ id: "3", amount: 900, status: "under_review" }),
      tx({ id: "4", amount: 30, status: "declined" }),
    ];
    expect(summarize(list, new Date("2026-06-20T00:00:00"))).toEqual({
      totalSent: 150,
      monthSpending: 100,
      heldForReview: 1,
      declined: 1,
      count: 4,
    });
  });

  it("exports CSV with quoted cells", () => {
    const csv = toCsv([tx({ description: 'say "hi", ok', category: "Food" })]);
    const [header, row] = csv.split("\n");
    expect(header).toBe("id,date,recipient,description,category,amount,status");
    expect(row).toContain('"say ""hi"", ok"');
    expect(row).toContain('"Food"');
  });
});
