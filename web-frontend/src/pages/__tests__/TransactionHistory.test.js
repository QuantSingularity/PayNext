import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { paymentService } from "../../services/api";
import TransactionHistory from "../TransactionHistory";

jest.mock("../../services/api", () => ({
  paymentService: { getPaymentHistory: jest.fn() },
}));

const PAYMENTS = [
  {
    id: 1,
    amount: 40,
    paymentDate: "2026-12-01T10:00:00",
    status: "PENDING",
    recipient: "Cafe Central",
    description: "Lunch",
  },
  {
    id: 2,
    amount: 15000,
    paymentDate: "2026-12-02T10:00:00",
    status: "UNDER_REVIEW",
    recipient: "Big Supplier",
    description: "Invoice",
  },
  {
    id: 3,
    amount: 900,
    paymentDate: "2026-12-03T10:00:00",
    status: "DECLINED",
    recipient: "Unknown Shop",
    description: "Suspicious",
  },
];

const MockTransactionHistory = () => (
  <BrowserRouter>
    <TransactionHistory />
  </BrowserRouter>
);

describe("TransactionHistory Page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // CRA's Jest preset enables resetMocks, so set the implementation here.
    paymentService.getPaymentHistory.mockResolvedValue(PAYMENTS);
  });

  test("renders page title", async () => {
    render(<MockTransactionHistory />);
    await waitFor(() => {
      expect(screen.getByText("Transaction History")).toBeInTheDocument();
    });
  });

  test("renders summary cards", async () => {
    render(<MockTransactionHistory />);
    await waitFor(() => {
      expect(screen.getByText("Total Sent")).toBeInTheDocument();
      expect(screen.getByText("Held for Review")).toBeInTheDocument();
      expect(screen.getByText("Declined")).toBeInTheDocument();
    });
  });

  test("renders filter dropdown", async () => {
    render(<MockTransactionHistory />);
    await waitFor(() => {
      expect(screen.getByLabelText(/Filter/i)).toBeInTheDocument();
    });
  });

  test("displays the payments returned by the API", async () => {
    render(<MockTransactionHistory />);
    await waitFor(() => {
      expect(screen.getByText("Lunch")).toBeInTheDocument();
      expect(screen.getByText("Invoice")).toBeInTheDocument();
      expect(screen.getByText("Suspicious")).toBeInTheDocument();
    });
    expect(paymentService.getPaymentHistory).toHaveBeenCalledTimes(1);
  });

  test("shows an error when loading fails", async () => {
    paymentService.getPaymentHistory.mockRejectedValue(new Error("down"));
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<MockTransactionHistory />);
    await waitFor(() => {
      expect(
        screen.getByText(/Failed to load transactions/i),
      ).toBeInTheDocument();
    });
  });

  test("offers CSV export of the shown payments", async () => {
    global.URL.createObjectURL = jest.fn(() => "blob:test");
    global.URL.revokeObjectURL = jest.fn();
    render(<MockTransactionHistory />);
    await waitFor(() => screen.getByText("Lunch"));
    fireEvent.click(screen.getByRole("button", { name: /export csv/i }));
    expect(global.URL.createObjectURL).toHaveBeenCalledTimes(1);
  });
});
