import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { paymentService } from "../../services/api";
import RequestMoney from "../RequestMoney";

jest.mock("../../services/api", () => ({
  paymentService: { requestMoney: jest.fn(), getPaymentRequests: jest.fn() },
}));

describe("RequestMoney Page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    paymentService.getPaymentRequests.mockResolvedValue([]);
    paymentService.requestMoney.mockResolvedValue({ id: 1 });
  });

  test("renders the form and an empty list", async () => {
    render(<RequestMoney />);
    expect(screen.getByLabelText(/Who should pay/i)).toBeInTheDocument();
    expect(await screen.findByText(/No requests yet/i)).toBeInTheDocument();
  });

  test("validates the amount before calling the API", async () => {
    render(<RequestMoney />);
    fireEvent.change(screen.getByLabelText(/Who should pay/i), {
      target: { value: "friend@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create request/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /greater than zero/i,
    );
    expect(paymentService.requestMoney).not.toHaveBeenCalled();
  });

  test("creates a request and reloads the list", async () => {
    render(<RequestMoney />);
    fireEvent.change(screen.getByLabelText(/Who should pay/i), {
      target: { value: "friend@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Amount/i), {
      target: { value: "12.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create request/i }));
    await waitFor(() =>
      expect(paymentService.requestMoney).toHaveBeenCalledWith({
        payer: "friend@example.com",
        amount: 12.5,
        description: "",
      }),
    );
    expect(
      await screen.findByText(/Payment request created/i),
    ).toBeInTheDocument();
    expect(paymentService.getPaymentRequests).toHaveBeenCalledTimes(2);
  });
});
