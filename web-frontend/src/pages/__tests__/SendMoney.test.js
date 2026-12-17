import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { paymentService } from "../../services/api";
import SendMoney from "../SendMoney";

jest.mock("../../services/api", () => ({
  paymentService: {
    sendMoney: jest.fn(),
    getPaymentHistory: jest.fn(),
    getPaymentMethods: jest.fn(),
  },
}));

const MockSendMoney = () => (
  <BrowserRouter>
    <SendMoney />
  </BrowserRouter>
);

describe("SendMoney Page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // resetMocks is enabled by the CRA preset, so set implementations here.
    paymentService.getPaymentHistory.mockResolvedValue([
      { id: 1, recipient: "cafe@example.com" },
      { id: 2, recipient: "rent@example.com" },
      { id: 3, recipient: "cafe@example.com" },
    ]);
    paymentService.getPaymentMethods.mockResolvedValue([
      { id: 9, type: "card", provider: "Visa", last4: "4242" },
    ]);
  });

  test("renders page title", () => {
    render(<MockSendMoney />);
    expect(screen.getByText("Send Money")).toBeInTheDocument();
  });

  test("renders recipient search field", () => {
    render(<MockSendMoney />);
    expect(
      screen.getByPlaceholderText(/Search recent recipients/i),
    ).toBeInTheDocument();
  });

  test("lists distinct recent recipients from the payment history", async () => {
    render(<MockSendMoney />);
    expect(await screen.findByText("rent@example.com")).toBeInTheDocument();
    expect(screen.getAllByText("cafe@example.com")).toHaveLength(1);
  });

  test("disables Continue until a recipient is selected", async () => {
    render(<MockSendMoney />);
    // The UI guards this by disabling Continue until a recipient is chosen, so
    // the button cannot be clicked instead of surfacing an error on click.
    const continueButton = screen.getByRole("button", { name: /Continue/i });
    expect(continueButton).toBeDisabled();
  });

  test("filters recipients and offers a typed recipient", async () => {
    render(<MockSendMoney />);
    await screen.findByText("rent@example.com");
    const searchField = screen.getByPlaceholderText(
      /Search recent recipients/i,
    );
    fireEvent.change(searchField, { target: { value: "rent" } });
    expect(screen.getByText("rent@example.com")).toBeInTheDocument();
    expect(screen.queryByText("cafe@example.com")).not.toBeInTheDocument();
    fireEvent.change(searchField, { target: { value: "new@example.com" } });
    expect(screen.getByText("new@example.com")).toBeInTheDocument();
  });

  test("shows stepper with 4 steps", () => {
    render(<MockSendMoney />);
    expect(screen.getByText("Select Recipient")).toBeInTheDocument();
    expect(screen.getByText("Enter Amount")).toBeInTheDocument();
    expect(screen.getByText("Select Payment Method")).toBeInTheDocument();
    expect(screen.getByText("Review & Confirm")).toBeInTheDocument();
  });

  test.each([
    ["PENDING", "Payment Successful!"],
    ["UNDER_REVIEW", "Payment Under Review"],
    ["DECLINED", "Payment Declined"],
  ])("reports a %s payment as '%s'", async (status, title) => {
    paymentService.sendMoney.mockResolvedValue({ id: 1, status });
    render(<MockSendMoney />);
    // The previous step stays mounted while it collapses, so wait until only
    // the current step's button is left before clicking it.
    const next = async (name) => {
      await waitFor(
        () => expect(screen.getAllByRole("button", { name })).toHaveLength(1),
        { timeout: 3000 },
      );
      fireEvent.click(screen.getByRole("button", { name }));
    };

    fireEvent.click(await screen.findByText("cafe@example.com"));
    await next(/Continue/i);
    fireEvent.change(await screen.findByLabelText(/Amount/i), {
      target: { value: "25" },
    });
    await next(/Continue/i);
    // Payment method step, which has a default selection.
    await screen.findByText("Visa ending in 4242", {}, { timeout: 3000 });
    await next(/Continue/i);
    await next(/^Send Money$/i);

    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(paymentService.sendMoney).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: "cafe@example.com",
        amount: 25,
      }),
    );
  });
});
