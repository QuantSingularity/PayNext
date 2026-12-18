import {
  apiClient,
  BASE_URL,
  mockApiClient,
  toStatus,
  useMockData,
} from "../lib/api-client";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

describe("mockApiClient", () => {
  it("uses the real backend unless sample data is requested", () => {
    expect(useMockData).toBe(false);
  });

  it("logs in with a username and returns a token and user", async () => {
    const res = await mockApiClient.login("alex", "secret");
    expect(res.success).toBe(true);
    expect(res.data?.token).toBeTruthy();
    expect(res.data?.user.username).toBe("alex");
  });

  it("rejects login with missing credentials", async () => {
    const res = await mockApiClient.login("", "");
    expect(res.success).toBe(false);
    expect(res.error?.message).toBeTruthy();
  });

  it("derives the total from accepted payments only", async () => {
    const balance = await mockApiClient.getBalance();
    const list = await mockApiClient.getTransactions();
    const accepted = list
      .data!.filter((t) => t.status === "pending")
      .reduce((s, t) => s + t.amount, 0);
    expect(balance.data?.balance).toBeCloseTo(accepted);
  });

  it("respects the transaction limit", async () => {
    const res = await mockApiClient.getTransactions(3);
    expect(res.data?.length).toBe(3);
  });

  it("records a sent payment and holds large ones for review", async () => {
    const small = await mockApiClient.sendPayment({
      recipient: "jordan",
      amount: 25,
      memo: "lunch",
    });
    expect(small.data?.status).toBe("pending");
    const large = await mockApiClient.sendPayment({
      recipient: "jordan",
      amount: 20000,
    });
    expect(large.data?.status).toBe("under_review");
    const stored = await mockApiClient.getTransaction(
      large.data!.transactionId,
    );
    expect(stored.data?.recipient).toBe("jordan");
  });

  it("rejects a payment with no amount", async () => {
    const res = await mockApiClient.sendPayment({
      recipient: "jordan",
      amount: 0,
    });
    expect(res.success).toBe(false);
  });

  it("stores requests and payment methods", async () => {
    await mockApiClient.requestPayment({ amount: 10, memo: "dinner" });
    expect(
      (await mockApiClient.getPaymentRequests()).data?.length,
    ).toBeGreaterThan(0);
    await mockApiClient.addPaymentMethod({
      type: "CARD",
      provider: "Visa",
      last4: "4242",
      label: "Visa ending 4242",
      isDefault: true,
    });
    expect((await mockApiClient.getPaymentMethods()).data?.[0].last4).toBe(
      "4242",
    );
  });

  it("updates the profile and reflects the change", async () => {
    const res = await mockApiClient.updateUserProfile({ name: "New Name" });
    expect(res.data?.name).toBe("New Name");
  });
});

describe("apiClient (real backend)", () => {
  const fetchMock = jest.fn();
  const reply = (status: number, body: unknown) =>
    fetchMock.mockResolvedValueOnce({
      ok: status >= 200 && status < 300,
      status,
      text: () => Promise.resolve(body === null ? "" : JSON.stringify(body)),
    });
  const lastCall = () => {
    const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
    return {
      url: url as string,
      init: init as RequestInit & { headers: Record<string, string> },
    };
  };

  beforeEach(async () => {
    fetchMock.mockReset();
    (global as unknown as { fetch: unknown }).fetch = fetchMock;
    apiClient.setUnauthorizedHandler(null);
    await apiClient.clearToken();
  });

  it("signs in with a username and maps the returned user", async () => {
    reply(200, {
      token: "jwt",
      user: {
        id: 7,
        username: "sam",
        name: "sam",
        email: "s@x.io",
        role: "ROLE_USER",
      },
    });
    const res = await apiClient.login(" sam ", "Passw0rd@1");
    const { url, init } = lastCall();
    expect(url).toBe(`${BASE_URL}/users/login`);
    expect(JSON.parse(init.body as string)).toEqual({
      username: "sam",
      password: "Passw0rd@1",
    });
    expect(init.headers.Authorization).toBeUndefined();
    expect(res.data?.user).toMatchObject({
      id: "7",
      username: "sam",
      email: "s@x.io",
    });
  });

  it("registers with a username, never a bare name", async () => {
    reply(201, { id: 9, username: "kim", email: "k@x.io", role: "ROLE_USER" });
    const res = await apiClient.register({
      username: "kim",
      email: "k@x.io",
      password: "Passw0rd@1",
    });
    expect(
      Object.keys(JSON.parse(lastCall().init.body as string)).sort(),
    ).toEqual(["email", "password", "username"]);
    expect(res.success).toBe(true);
  });

  it("returns the server's error text and status", async () => {
    reply(400, { error: "Username is already taken" });
    const res = await apiClient.register({
      username: "kim",
      email: "k@x.io",
      password: "Passw0rd@1",
    });
    expect(res.error).toEqual({
      message: "Username is already taken",
      status: 400,
    });
  });

  it("does not treat a failed sign-in as an expired session", async () => {
    const handler = jest.fn();
    apiClient.setUnauthorizedHandler(handler);
    await apiClient.setToken("old");
    reply(401, { error: "Invalid credentials" });
    await apiClient.login("sam", "wrong");
    expect(handler).not.toHaveBeenCalled();
  });

  it("signs the user out when the gateway rejects the token", async () => {
    const handler = jest.fn();
    apiClient.setUnauthorizedHandler(handler);
    await apiClient.setToken("expired");
    reply(401, null);
    const res = await apiClient.getBalance();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(res.error?.status).toBe(401);
  });

  it("sends the bearer token and a device id", async () => {
    await apiClient.setToken("abc");
    reply(200, { balance: "12.50", currency: "USD" });
    const res = await apiClient.getBalance();
    const { init } = lastCall();
    expect(init.headers.Authorization).toBe("Bearer abc");
    expect(init.headers["X-Device-Id"]).toBeTruthy();
    expect(res.data).toEqual({ balance: 12.5, currency: "USD" });
  });

  it("lists payments newest first, maps statuses and applies the limit", async () => {
    reply(200, [
      {
        id: 1,
        amount: 5,
        paymentDate: "2026-01-01T10:00:00",
        status: "PENDING",
        recipient: "a",
      },
      {
        id: 2,
        amount: 9,
        paymentDate: "2026-03-01T10:00:00",
        status: "UNDER_REVIEW",
        recipient: "b",
        category: "Food",
      },
      {
        id: 3,
        amount: 7,
        paymentDate: "2026-02-01T10:00:00",
        status: "DECLINED",
        recipient: "c",
      },
    ]);
    const res = await apiClient.getTransactions(2);
    expect(res.data?.map((t) => [t.id, t.status])).toEqual([
      ["2", "under_review"],
      ["3", "declined"],
    ]);
    expect(res.data?.[0].category).toBe("Food");
  });

  it("sends a payment as a transfer with the memo as description", async () => {
    reply(201, { id: 11, status: "UNDER_REVIEW", category: "Shopping" });
    const res = await apiClient.sendPayment({
      recipient: "jo",
      amount: 99.5,
      memo: "shoes",
    });
    expect(JSON.parse(lastCall().init.body as string)).toEqual({
      recipient: "jo",
      amount: 99.5,
      description: "shoes",
      type: "transfer",
    });
    expect(res.data).toEqual({
      transactionId: "11",
      status: "under_review",
      category: "Shopping",
    });
  });

  it("strips phone separators and skips empty profile fields", async () => {
    reply(200, {
      id: 1,
      username: "sam",
      name: "Sam Lee",
      email: "s@x.io",
      phone: "+15550142",
    });
    await apiClient.updateUserProfile({
      name: "Sam Lee",
      phone: "+1 (555) 0142",
      city: "  ",
      address: "",
    });
    expect(JSON.parse(lastCall().init.body as string)).toEqual({
      name: "Sam Lee",
      phone: "+15550142",
    });
  });

  it("reads the default flag the backend serialises as 'default'", async () => {
    reply(200, [
      {
        id: 1,
        type: "CARD",
        provider: "Visa",
        last4: "4242",
        label: "x",
        default: true,
      },
    ]);
    const res = await apiClient.getPaymentMethods();
    expect(res.data?.[0].isDefault).toBe(true);
  });

  it("reports an unreachable server", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Network request failed"));
    const res = await apiClient.getBalance();
    expect(res.error?.code).toBe("network");
    expect(res.error?.message).toContain(BASE_URL);
  });

  it("maps backend status names", () => {
    expect(toStatus("PENDING")).toBe("pending");
    expect(toStatus("under_review")).toBe("under_review");
    expect(toStatus("DECLINED")).toBe("declined");
    expect(toStatus(undefined)).toBe("pending");
  });
});
