import { buildPaymentLink, parsePaymentLink } from "../lib/payment-link";

describe("payment links", () => {
  it("round-trips a link with awkward characters", () => {
    const link = buildPaymentLink({
      recipient: "sam lee&co",
      amount: 12.5,
      memo: "lunch & drinks = 100%",
      ref: "42",
    });
    expect(link.startsWith("paynext://pay?")).toBe(true);
    expect(parsePaymentLink(link)).toEqual({
      recipient: "sam lee&co",
      amount: 12.5,
      memo: "lunch & drinks = 100%",
      ref: "42",
    });
  });

  it("builds a link with only a recipient", () => {
    expect(buildPaymentLink({ recipient: "sam" })).toBe("paynext://pay?to=sam");
  });

  it("reads links from the earlier app version", () => {
    const details = encodeURIComponent(
      JSON.stringify({ userId: 5, amount: 30, memo: "old" }),
    );
    expect(parsePaymentLink(`paynext://request?details=${details}`)).toEqual({
      recipient: "5",
      amount: 30,
      memo: "old",
    });
  });

  it("accepts a plain username or e-mail address", () => {
    expect(parsePaymentLink("sam@example.com")).toEqual({
      recipient: "sam@example.com",
    });
  });

  it("rejects things that are not payable", () => {
    expect(parsePaymentLink("")).toBeNull();
    expect(parsePaymentLink("https://example.com/x")).toBeNull();
    expect(parsePaymentLink("two words")).toBeNull();
    expect(parsePaymentLink("paynext://pay")).toBeNull();
    expect(parsePaymentLink("paynext://pay?amount=5")).toBeNull();
    expect(parsePaymentLink("paynext://pay?details=%7Bbroken")).toBeNull();
  });

  it("ignores a bad amount but keeps the recipient", () => {
    expect(parsePaymentLink("paynext://pay?to=sam&amount=-4")).toEqual({
      recipient: "sam",
      amount: undefined,
      memo: undefined,
      ref: undefined,
    });
  });
});
