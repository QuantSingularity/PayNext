import {
  Alert,
  Box,
  Button,
  Container,
  List,
  ListItem,
  ListItemText,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useState } from "react";
import { paymentService } from "../services/api";

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    amount,
  );

const RequestMoney = () => {
  const [form, setForm] = useState({ payer: "", amount: "", description: "" });
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      setRequests((await paymentService.getPaymentRequests()) || []);
    } catch (e) {
      setError("Could not load your payment requests.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    const amount = parseFloat(form.amount);
    if (!form.payer.trim()) {
      setError("Please enter who should pay (e-mail, phone or PayNext ID).");
      return;
    }
    if (!(amount > 0)) {
      setError("Please enter an amount greater than zero.");
      return;
    }
    setSubmitting(true);
    try {
      await paymentService.requestMoney({
        payer: form.payer.trim(),
        amount,
        description: form.description,
      });
      setSuccess("Payment request created.");
      setForm({ payer: "", amount: "", description: "" });
      await load();
    } catch (err) {
      setError("Failed to create the payment request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Typography
        variant="h4"
        component="h1"
        sx={{ mb: 3, fontWeight: "bold" }}
      >
        Request Money
      </Typography>
      <Paper sx={{ p: 3, borderRadius: 4 }}>
        {error && (
          <Alert severity="error" role="alert" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {success}
          </Alert>
        )}
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <TextField
            fullWidth
            margin="normal"
            label="Who should pay?"
            name="payer"
            value={form.payer}
            onChange={handleChange}
          />
          <TextField
            fullWidth
            margin="normal"
            label="Amount"
            name="amount"
            type="number"
            inputProps={{ min: 0, step: "0.01" }}
            value={form.amount}
            onChange={handleChange}
          />
          <TextField
            fullWidth
            margin="normal"
            label="Description"
            name="description"
            value={form.description}
            onChange={handleChange}
          />
          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={submitting}
            sx={{ mt: 2 }}
          >
            Create request
          </Button>
        </Box>
      </Paper>

      <Typography variant="h6" sx={{ mt: 4, mb: 1 }}>
        Your requests
      </Typography>
      <Paper sx={{ borderRadius: 4 }}>
        {requests.length === 0 ? (
          <Typography color="text.secondary" sx={{ p: 3 }}>
            No requests yet.
          </Typography>
        ) : (
          <List>
            {requests.map((r) => (
              <ListItem key={r.id} divider>
                <ListItemText
                  primary={`${formatCurrency(r.amount)} from ${
                    r.payer || "unspecified"
                  }`}
                  secondary={`${
                    r.description || "No description"
                  } - ${String(r.status).toLowerCase()}`}
                />
              </ListItem>
            ))}
          </List>
        )}
      </Paper>
    </Container>
  );
};

export default RequestMoney;
