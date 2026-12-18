import {
  isValidEmail,
  isValidPassword,
  isValidPhone,
  isValidUsername,
  normalizePhone,
} from "../lib/validation";

describe("validation (mirrors the backend rules)", () => {
  it("accepts and rejects passwords like PasswordValidator", () => {
    expect(isValidPassword("Passw0rd@1")).toBe(true);
    expect(isValidPassword("short1A@")).toBe(true);
    expect(isValidPassword("nouppercase1@")).toBe(false);
    expect(isValidPassword("NOLOWERCASE1@")).toBe(false);
    expect(isValidPassword("NoDigits@@@")).toBe(false);
    expect(isValidPassword("NoSpecial123A")).toBe(false);
    expect(isValidPassword("Has Space1@a")).toBe(false);
    expect(isValidPassword("Aa1@" + "x".repeat(17))).toBe(false);
    expect(isValidPassword("Aa1@xyz")).toBe(false);
  });

  it("checks e-mail addresses", () => {
    expect(isValidEmail("a.b+c@example.co")).toBe(true);
    expect(isValidEmail("no-at-sign")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
  });

  it("requires usernames without spaces", () => {
    expect(isValidUsername("sam_lee")).toBe(true);
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("has space")).toBe(false);
  });

  it("normalises and validates phone numbers", () => {
    expect(normalizePhone("+1 (555) 014-2")).toBe("+15550142");
    expect(isValidPhone("+1 (555) 0142")).toBe(true);
    expect(isValidPhone("0123456")).toBe(false);
    expect(isValidPhone("abc")).toBe(false);
  });
});
