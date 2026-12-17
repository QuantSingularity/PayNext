import { render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import Dashboard from "../Dashboard";

jest.mock("../../services/api", () => ({
  paymentService: {
    getBalance: jest.fn(),
    getPaymentHistory: jest.fn(),
  },
}));

import { paymentService } from "../../services/api";

const recent = new Date().toISOString();
const PAYMENTS = [
  {
    id: 1,
    amount: 40,
    paymentDate: recent,
    status: "PENDING",
    recipient: "Cafe Central",
    description: "Lunch",
  },
  {
    id: 2,
    amount: 15000,
    paymentDate: recent,
    status: "UNDER_REVIEW",
    recipient: "Big Supplier",
    description: "Invoice",
  },
];

const MockDashboard = () => (
  <BrowserRouter>
    <Dashboard />
  </BrowserRouter>
);

describe("Dashboard Page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    paymentService.getBalance.mockResolvedValue({
      balance: 40,
      currency: "USD",
    });
    paymentService.getPaymentHistory.mockResolvedValue(PAYMENTS);
  });

  test("shows loading spinner initially", () => {
    render(<MockDashboard />);
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  test("renders dashboard heading after load", async () => {
    render(<MockDashboard />);
    await waitFor(() => {
      expect(screen.getByText("Dashboard")).toBeInTheDocument();
    });
  });

  test("displays Total Sent card after load", async () => {
    render(<MockDashboard />);
    await waitFor(() => {
      expect(screen.getByText(/Total Sent/i)).toBeInTheDocument();
    });
  });

  test("displays Quick Stats section", async () => {
    render(<MockDashboard />);
    await waitFor(() => {
      expect(screen.getByText(/Quick Stats/i)).toBeInTheDocument();
      expect(screen.getByText(/Monthly Spending/i)).toBeInTheDocument();
      expect(screen.getByText(/Held for Review/i)).toBeInTheDocument();
    });
  });

  test("displays Recent Transactions section", async () => {
    render(<MockDashboard />);
    await waitFor(() => {
      expect(screen.getByText(/Recent Transactions/i)).toBeInTheDocument();
    });
  });

  test("displays Send Money button", async () => {
    render(<MockDashboard />);
    await waitFor(() => {
      const sendButtons = screen.getAllByText(/Send Money/i);
      expect(sendButtons.length).toBeGreaterThan(0);
    });
  });

  test("shows real payments returned by the API", async () => {
    render(<MockDashboard />);
    await waitFor(() => {
      expect(screen.getByText(/To: Cafe Central/i)).toBeInTheDocument();
      expect(screen.getByText(/To: Big Supplier/i)).toBeInTheDocument();
    });
    expect(paymentService.getBalance).toHaveBeenCalledTimes(1);
    expect(paymentService.getPaymentHistory).toHaveBeenCalledTimes(1);
  });

  test("shows an error message when the API fails", async () => {
    paymentService.getBalance.mockRejectedValue(new Error("down"));
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<MockDashboard />);
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/could not load/i);
    });
  });
});
