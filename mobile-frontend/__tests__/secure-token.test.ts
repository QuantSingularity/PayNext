import * as SecureStore from "expo-secure-store";
import { getDeviceId, getSecureItem, setSecureItem } from "../lib/secure-token";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock("react-native", () => ({ Platform: { OS: "ios" } }));

jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

describe("secure-token on a native platform", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("stores and reads values through the keychain", async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue("abc");
    await setSecureItem("auth_token", "abc");
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith("auth_token", "abc");
    expect(await getSecureItem("auth_token")).toBe("abc");
  });

  it("creates a device id once and reuses it", async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce(null);
    const first = await getDeviceId();
    expect(first).toMatch(/^m-/);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith("device_id", first);

    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce(first);
    expect(await getDeviceId()).toBe(first);
  });
});
