// API client for the PayNext gateway (http://<host>:8002/api).
//
// Gateway paths used:  /users/*  -> user-service,  /payments/*  -> payment-service.
// The backend records outgoing payments only, so there is no "received" direction
// and the "balance" it reports is the sum of the user's accepted payments.
//
// Set EXPO_PUBLIC_USE_MOCK_DATA=true to use the built-in sample data instead.

import {
  getDeviceId,
  getSecureItem,
  removeSecureItem,
  setSecureItem,
} from "./secure-token";

// ----- Types -----

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  country?: string;
}

export type TransactionStatus = "pending" | "under_review" | "declined";

export interface Transaction {
  id: string;
  amount: number;
  date: string;
  description: string;
  recipient: string;
  status: TransactionStatus;
  category?: string | null;
}

export interface BalanceData {
  balance: number;
  currency: string;
}

export interface PaymentRequestRecord {
  id: string;
  amount: number;
  description: string;
  payer?: string;
  status: string;
  createdAt: string;
}

export interface PaymentMethod {
  id: string;
  type: string;
  provider: string;
  last4: string;
  label: string;
  isDefault: boolean;
}

export interface ProfileUpdate {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  country?: string;
}

export interface ApiError {
  message: string;
  code?: string;
  status?: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
}

export interface PayNextApi {
  login(
    username: string,
    password: string,
  ): Promise<ApiResponse<{ token: string; user: User }>>;
  register(data: {
    username: string;
    email: string;
    password: string;
  }): Promise<ApiResponse<{ user: User }>>;
  loadToken(): Promise<void>;
  setToken(token: string): Promise<void>;
  clearToken(): Promise<void>;
  getUserProfile(): Promise<ApiResponse<User>>;
  updateUserProfile(data: ProfileUpdate): Promise<ApiResponse<User>>;
  changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<ApiResponse<{ message: string }>>;
  deactivateAccount(userId: string): Promise<ApiResponse<{ message: string }>>;
  getBalance(): Promise<ApiResponse<BalanceData>>;
  getTransactions(limit?: number): Promise<ApiResponse<Transaction[]>>;
  getTransaction(id: string): Promise<ApiResponse<Transaction>>;
  sendPayment(data: {
    recipient: string;
    amount: number;
    memo?: string;
  }): Promise<
    ApiResponse<{
      transactionId: string;
      status: TransactionStatus;
      category?: string | null;
    }>
  >;
  requestPayment(data: {
    amount: number;
    memo?: string;
    payer?: string;
  }): Promise<
    ApiResponse<{ requestId: string; request: PaymentRequestRecord }>
  >;
  getPaymentRequests(): Promise<ApiResponse<PaymentRequestRecord[]>>;
  getPaymentMethods(): Promise<ApiResponse<PaymentMethod[]>>;
  addPaymentMethod(data: {
    type: string;
    provider: string;
    last4: string;
    label: string;
    isDefault: boolean;
  }): Promise<ApiResponse<PaymentMethod>>;
}

// ----- Configuration -----

const TOKEN_KEY = "auth_token";
const REQUEST_TIMEOUT_MS = 15000;

export const BASE_URL = (
  process.env.EXPO_PUBLIC_API_GATEWAY_URL ?? "http://localhost:8002/api"
).replace(/\/+$/, "");

export const useMockData = process.env.EXPO_PUBLIC_USE_MOCK_DATA === "true";

// ----- Mapping backend records -----

/* eslint-disable @typescript-eslint/no-explicit-any */
const text = (v: unknown): string | undefined =>
  v === null || v === undefined || v === "" ? undefined : String(v);

export function toUser(raw: any): User {
  return {
    id: String(raw?.id ?? ""),
    username: String(raw?.username ?? ""),
    name: String(raw?.name ?? raw?.username ?? ""),
    email: String(raw?.email ?? ""),
    phone: text(raw?.phone ?? raw?.phoneNumber),
    address: text(raw?.address),
    city: text(raw?.city),
    postalCode: text(raw?.postalCode),
    country: text(raw?.country),
  };
}

export function toStatus(raw: unknown): TransactionStatus {
  switch (String(raw ?? "").toUpperCase()) {
    case "UNDER_REVIEW":
      return "under_review";
    case "DECLINED":
      return "declined";
    default:
      return "pending";
  }
}

export function toTransaction(raw: any): Transaction {
  return {
    id: String(raw.id),
    amount: Number(raw.amount ?? 0),
    date: String(raw.paymentDate ?? raw.date ?? ""),
    description: String(raw.description || "Payment"),
    recipient: String(raw.recipient || "Unknown recipient"),
    status: toStatus(raw.status),
    category: text(raw.category) ?? null,
  };
}

export function toPaymentRequest(raw: any): PaymentRequestRecord {
  return {
    id: String(raw.id),
    amount: Number(raw.amount ?? 0),
    description: String(raw.description ?? ""),
    payer: text(raw.payer),
    status: String(raw.status ?? "PENDING"),
    createdAt: String(raw.createdAt ?? ""),
  };
}

export function toPaymentMethod(raw: any): PaymentMethod {
  return {
    id: String(raw.id),
    type: String(raw.type ?? ""),
    provider: String(raw.provider ?? ""),
    last4: String(raw.last4 ?? ""),
    label: String(raw.label ?? ""),
    // The backend serialises its isDefault flag as "default".
    isDefault: Boolean(raw.default ?? raw.isDefault),
  };
}

const newestFirst = (a: Transaction, b: Transaction) =>
  new Date(b.date).getTime() - new Date(a.date).getTime();

// ----- Real client -----

type RequestOptions = { method?: string; body?: unknown; auth?: boolean };

class ApiClient implements PayNextApi {
  private token: string | null = null;
  private onUnauthorized: (() => void) | null = null;

  /** Called when the gateway rejects the stored token (expired or revoked). */
  setUnauthorizedHandler(handler: (() => void) | null): void {
    this.onUnauthorized = handler;
  }

  async loadToken(): Promise<void> {
    this.token = await getSecureItem(TOKEN_KEY);
  }

  async setToken(token: string): Promise<void> {
    this.token = token;
    await setSecureItem(TOKEN_KEY, token);
  }

  async clearToken(): Promise<void> {
    this.token = null;
    await removeSecureItem(TOKEN_KEY);
  }

  private async request<T>(
    path: string,
    options: RequestOptions = {},
  ): Promise<ApiResponse<T>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Device-Id": await getDeviceId(),
      };
      if (this.token && options.auth !== false) {
        headers.Authorization = `Bearer ${this.token}`;
      }
      const response = await fetch(`${BASE_URL}${path}`, {
        method: options.method ?? "GET",
        headers,
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
      const raw = await response.text();
      let parsed: any = null;
      try {
        parsed = raw ? JSON.parse(raw) : null;
      } catch {
        parsed = null;
      }
      if (!response.ok) {
        if (response.status === 401 && options.auth !== false && this.token) {
          await this.clearToken();
          this.onUnauthorized?.();
        }
        return {
          success: false,
          error: {
            message: errorMessage(response.status, parsed),
            status: response.status,
          },
        };
      }
      return { success: true, data: parsed as T };
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "AbortError";
      return {
        success: false,
        error: {
          message: timedOut
            ? "The server took too long to respond. Please try again."
            : `Cannot reach the PayNext server at ${BASE_URL}. Check your connection and the gateway address.`,
          code: timedOut ? "timeout" : "network",
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async login(username: string, password: string) {
    const res = await this.request<{ token: string; user: any }>(
      "/users/login",
      {
        method: "POST",
        body: { username: username.trim(), password },
        auth: false,
      },
    );
    if (res.success && res.data?.token) {
      return {
        success: true,
        data: { token: res.data.token, user: toUser(res.data.user) },
      };
    }
    return {
      success: false,
      error: res.error ?? { message: "Sign in failed." },
    };
  }

  async register(data: { username: string; email: string; password: string }) {
    const res = await this.request<any>("/users/register", {
      method: "POST",
      body: {
        username: data.username.trim(),
        email: data.email.trim(),
        password: data.password,
      },
      auth: false,
    });
    return res.success
      ? { success: true, data: { user: toUser(res.data) } }
      : { success: false, error: res.error };
  }

  async getUserProfile() {
    const res = await this.request<any>("/users/profile");
    return res.success
      ? { success: true, data: toUser(res.data) }
      : { success: false, error: res.error };
  }

  async updateUserProfile(data: ProfileUpdate) {
    const body: Record<string, string> = {};
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === "string" && value.trim() !== "") {
        body[key] =
          key === "phone" ? value.replace(/[^+0-9]/g, "") : value.trim();
      }
    }
    const res = await this.request<any>("/users/profile", {
      method: "PUT",
      body,
    });
    return res.success
      ? { success: true, data: toUser(res.data) }
      : { success: false, error: res.error };
  }

  changePassword(currentPassword: string, newPassword: string) {
    return this.request<{ message: string }>("/users/change-password", {
      method: "POST",
      body: { currentPassword, newPassword },
    });
  }

  deactivateAccount(userId: string) {
    return this.request<{ message: string }>(
      `/users/${encodeURIComponent(userId)}`,
      { method: "DELETE" },
    );
  }

  async getBalance() {
    const res = await this.request<{
      balance: number | string;
      currency?: string;
    }>("/payments/balance");
    return res.success && res.data
      ? {
          success: true,
          data: {
            balance: Number(res.data.balance ?? 0),
            currency: res.data.currency ?? "USD",
          },
        }
      : { success: false, error: res.error };
  }

  async getTransactions(limit = 50) {
    const res = await this.request<any[]>("/payments");
    if (!res.success) return { success: false, error: res.error };
    const list = (Array.isArray(res.data) ? res.data : []).map(toTransaction);
    return { success: true, data: list.sort(newestFirst).slice(0, limit) };
  }

  async getTransaction(id: string) {
    const res = await this.request<any>(`/payments/${encodeURIComponent(id)}`);
    return res.success
      ? { success: true, data: toTransaction(res.data) }
      : { success: false, error: res.error };
  }

  async sendPayment(data: {
    recipient: string;
    amount: number;
    memo?: string;
  }) {
    const res = await this.request<any>("/payments", {
      method: "POST",
      body: {
        recipient: data.recipient.trim(),
        amount: data.amount,
        description: data.memo?.trim() || undefined,
        type: "transfer",
      },
    });
    return res.success && res.data
      ? {
          success: true,
          data: {
            transactionId: String(res.data.id),
            status: toStatus(res.data.status),
            category: text(res.data.category) ?? null,
          },
        }
      : { success: false, error: res.error };
  }

  async requestPayment(data: {
    amount: number;
    memo?: string;
    payer?: string;
  }) {
    const res = await this.request<any>("/payments/requests", {
      method: "POST",
      body: {
        amount: data.amount,
        description: data.memo?.trim() || undefined,
        payer: data.payer?.trim() || undefined,
      },
    });
    if (!res.success || !res.data) return { success: false, error: res.error };
    const request = toPaymentRequest(res.data);
    return { success: true, data: { requestId: request.id, request } };
  }

  async getPaymentRequests() {
    const res = await this.request<any[]>("/payments/requests");
    return res.success
      ? {
          success: true,
          data: (Array.isArray(res.data) ? res.data : [])
            .map(toPaymentRequest)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        }
      : { success: false, error: res.error };
  }

  async getPaymentMethods() {
    const res = await this.request<any[]>("/payments/methods");
    return res.success
      ? {
          success: true,
          data: (Array.isArray(res.data) ? res.data : []).map(toPaymentMethod),
        }
      : { success: false, error: res.error };
  }

  async addPaymentMethod(data: {
    type: string;
    provider: string;
    last4: string;
    label: string;
    isDefault: boolean;
  }) {
    const res = await this.request<any>("/payments/methods", {
      method: "POST",
      body: {
        type: data.type,
        provider: data.provider,
        last4: data.last4,
        label: data.label,
        default: data.isDefault,
      },
    });
    return res.success
      ? { success: true, data: toPaymentMethod(res.data) }
      : { success: false, error: res.error };
  }
}

function errorMessage(status: number, body: any): string {
  const fromBody =
    body && typeof body.error === "string"
      ? body.error
      : body && typeof body.message === "string"
        ? body.message
        : null;
  if (status === 429)
    return "Too many requests. Please wait a moment and try again.";
  if (status === 401)
    return fromBody ?? "Your session has expired. Please sign in again.";
  if (status === 503 || status === 502 || status === 504) {
    return "The PayNext service is temporarily unavailable. Please try again.";
  }
  return fromBody ?? `Request failed with status ${status}.`;
}

export const apiClient = new ApiClient();

// ----- Mock client (sample data, no backend) -----

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const ok = <T>(data: T): ApiResponse<T> => ({ success: true, data });
const fail = <T>(message: string): ApiResponse<T> => ({
  success: false,
  error: { message },
});

const MOCK_USER: User = {
  id: "1001",
  username: "alex",
  name: "Alex Morgan",
  email: "alex.morgan@example.com",
  phone: "+15550142",
};

const daysAgo = (n: number) =>
  new Date(Date.now() - n * 86400000).toISOString();

let mockUser: User = { ...MOCK_USER };
let mockTransactions: Transaction[] = [
  {
    id: "7",
    amount: 54.2,
    date: daysAgo(1),
    description: "Coffee shop",
    recipient: "bean-bar",
    status: "pending",
    category: "Food & Drink",
  },
  {
    id: "6",
    amount: 1200,
    date: daysAgo(3),
    description: "Rent payment",
    recipient: "landlord",
    status: "pending",
    category: "Housing",
  },
  {
    id: "5",
    amount: 15.99,
    date: daysAgo(5),
    description: "Subscription",
    recipient: "streamly",
    status: "pending",
    category: "Entertainment",
  },
  {
    id: "4",
    amount: 12500,
    date: daysAgo(8),
    description: "Equipment",
    recipient: "tool-depot",
    status: "under_review",
    category: null,
  },
  {
    id: "3",
    amount: 200,
    date: daysAgo(12),
    description: "Transfer",
    recipient: "jordan",
    status: "declined",
    category: null,
  },
];
let mockRequests: PaymentRequestRecord[] = [];
let mockMethods: PaymentMethod[] = [];
let nextId = 100;

class MockApiClient implements PayNextApi {
  loadToken() {
    return apiClient.loadToken();
  }
  setToken(token: string) {
    return apiClient.setToken(token);
  }
  clearToken() {
    return apiClient.clearToken();
  }

  async login(username: string, password: string) {
    await delay(300);
    if (!username || !password)
      return fail<{ token: string; user: User }>(
        "Username and password are required",
      );
    mockUser = { ...MOCK_USER, username, name: MOCK_USER.name };
    return ok({ token: `mock-token-${Date.now()}`, user: mockUser });
  }

  async register(data: { username: string; email: string; password: string }) {
    await delay(300);
    if (!data.username || !data.email || !data.password)
      return fail<{ user: User }>("All fields are required");
    mockUser = {
      ...MOCK_USER,
      username: data.username,
      name: data.username,
      email: data.email,
    };
    return ok({ user: mockUser });
  }

  async getUserProfile() {
    await delay(150);
    return ok(mockUser);
  }

  async updateUserProfile(data: ProfileUpdate) {
    await delay(200);
    mockUser = { ...mockUser, ...data };
    return ok(mockUser);
  }

  async changePassword(currentPassword: string, newPassword: string) {
    await delay(200);
    if (!currentPassword || !newPassword)
      return fail<{ message: string }>("Both passwords are required");
    return ok({ message: "Password changed" });
  }

  async deactivateAccount() {
    await delay(200);
    return ok({ message: "Account deactivated" });
  }

  async getBalance() {
    await delay(200);
    const balance = mockTransactions
      .filter((t) => t.status === "pending")
      .reduce((s, t) => s + t.amount, 0);
    return ok({ balance, currency: "USD" });
  }

  async getTransactions(limit = 50) {
    await delay(250);
    return ok([...mockTransactions].sort(newestFirst).slice(0, limit));
  }

  async getTransaction(id: string) {
    await delay(100);
    const found = mockTransactions.find((t) => t.id === id);
    return found ? ok(found) : fail<Transaction>("Payment not found");
  }

  async sendPayment(data: {
    recipient: string;
    amount: number;
    memo?: string;
  }) {
    await delay(400);
    if (!data.recipient || !(data.amount > 0)) {
      return fail<{
        transactionId: string;
        status: TransactionStatus;
        category?: string | null;
      }>("A recipient and amount are required");
    }
    const tx: Transaction = {
      id: String(nextId++),
      amount: data.amount,
      date: new Date().toISOString(),
      description: data.memo || "Payment",
      recipient: data.recipient,
      status: data.amount >= 10000 ? "under_review" : "pending",
      category: null,
    };
    mockTransactions = [tx, ...mockTransactions];
    return ok({
      transactionId: tx.id,
      status: tx.status,
      category: tx.category,
    });
  }

  async requestPayment(data: {
    amount: number;
    memo?: string;
    payer?: string;
  }) {
    await delay(400);
    if (!(data.amount > 0))
      return fail<{ requestId: string; request: PaymentRequestRecord }>(
        "An amount is required",
      );
    const request: PaymentRequestRecord = {
      id: String(nextId++),
      amount: data.amount,
      description: data.memo ?? "",
      payer: data.payer,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };
    mockRequests = [request, ...mockRequests];
    return ok({ requestId: request.id, request });
  }

  async getPaymentRequests() {
    await delay(150);
    return ok(mockRequests);
  }

  async getPaymentMethods() {
    await delay(150);
    return ok(mockMethods);
  }

  async addPaymentMethod(data: {
    type: string;
    provider: string;
    last4: string;
    label: string;
    isDefault: boolean;
  }) {
    await delay(200);
    const method: PaymentMethod = { id: String(nextId++), ...data };
    mockMethods = [method, ...mockMethods];
    return ok(method);
  }
}

export const mockApiClient = new MockApiClient();

/** The client every screen uses: the real backend unless sample data was requested. */
export const api: PayNextApi = useMockData ? mockApiClient : apiClient;
