import {
  AccountBalance as AccountBalanceIcon,
  Check as CheckIcon,
  CreditCard as CreditCardIcon,
  Search as SearchIcon,
  Send as SendIcon,
} from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Divider,
  FormControl,
  FormControlLabel,
  FormLabel,
  Grid,
  InputAdornment,
  Paper,
  Radio,
  RadioGroup,
  Step,
  StepContent,
  StepLabel,
  Stepper,
  TextField,
  Typography,
  useTheme,
} from "@mui/material";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatedElement } from "../components/AnimationComponents";
import { paymentService } from "../services/api";

// What the user is told depends on how the backend screened the payment.
const OUTCOMES = {
  DECLINED: {
    color: "error.main",
    title: "Payment Declined",
    message: (amount, name) =>
      `Your payment of ${amount} to ${name} was declined. ` +
      "No money was sent.",
  },
  UNDER_REVIEW: {
    color: "warning.main",
    title: "Payment Under Review",
    message: (amount, name) =>
      `Your payment of ${amount} to ${name} is being checked. ` +
      "We will notify you of the outcome.",
  },
  DEFAULT: {
    color: "success.main",
    title: "Payment Successful!",
    message: (amount, name) =>
      `You have successfully sent ${amount} to ${name}.`,
  },
};

const SendMoney = () => {
  const theme = useTheme();
  const navigate = useNavigate();

  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const [formData, setFormData] = useState({
    recipient: "",
    amount: "",
    paymentMethod: "card",
    note: "",
  });

  const [searchQuery, setSearchQuery] = useState("");

  // Recipients are free text on the backend (an e-mail address, phone number or
  // PayNext ID), so suggestions come from the user's own payment history
  // and any other text typed into the search box can be used as a new
  // recipient.
  const [history, setHistory] = useState([]);
  const [storedMethods, setStoredMethods] = useState([]);

  useEffect(() => {
    let active = true;
    paymentService
      .getPaymentHistory?.()
      ?.then((payments) => active && setHistory(payments || []))
      .catch(() => {});
    paymentService
      .getPaymentMethods?.()
      ?.then((methods) => active && setStoredMethods(methods || []))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const initials = (text) =>
    text
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "?";

  const allRecipients = [
    ...new Set(history.map((p) => p.recipient).filter(Boolean)),
  ].map((recipient) => ({
    id: `recent:${recipient}`,
    name: recipient,
    email: recipient,
    avatar: initials(recipient),
  }));

  const query = searchQuery.trim();
  const searchResults = allRecipients.filter(
    (user) => !query || user.name.toLowerCase().includes(query.toLowerCase()),
  );
  if (query && !allRecipients.some((u) => u.email === query)) {
    searchResults.push({
      id: `new:${query}`,
      name: query,
      email: query,
      avatar: "+",
    });
  }

  const describeMethod = (type, fallback) => {
    const stored = storedMethods.find((m) => m.type === type);
    return stored
      ? `${stored.provider || fallback} ending in ${stored.last4}`
      : fallback;
  };

  const paymentMethods = [
    {
      id: "card",
      type: "card",
      name: describeMethod("card", "Debit or credit card"),
      icon: <CreditCardIcon />,
    },
    {
      id: "bank",
      type: "bank",
      name: describeMethod("bank", "Bank transfer"),
      icon: <AccountBalanceIcon />,
    },
  ];

  const handleNext = () => {
    if (activeStep === 0 && !formData.recipient) {
      setError("Please select a recipient");
      return;
    }

    if (activeStep === 1) {
      if (!formData.amount) {
        setError("Please enter an amount");
        return;
      }
      const parsed = parseFloat(formData.amount);
      if (isNaN(parsed) || parsed <= 0) {
        setError("Please enter a valid amount greater than zero");
        return;
      }
    }

    setError("");
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
    setError("");
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleRecipientSelect = (recipient) => {
    setFormData({
      ...formData,
      recipient: recipient,
    });
    setError("");
  };

  const handlePaymentMethodSelect = (method) => {
    setFormData({
      ...formData,
      paymentMethod: method,
    });
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError("");

    try {
      const payment = await paymentService.sendMoney({
        recipient: formData.recipient.email,
        amount: parseFloat(formData.amount),
        description: formData.note,
        type: "debit",
      });
      setResult(payment);
    } catch (err) {
      setError("Failed to process payment. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const outcome = OUTCOMES[result?.status] || OUTCOMES.DEFAULT;

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const steps = [
    {
      label: "Select Recipient",
      description: "Choose who you want to send money to.",
      content: (
        <Box sx={{ mt: 2 }}>
          <TextField
            fullWidth
            placeholder="Search recent recipients or enter an e-mail or ID"
            variant="outlined"
            value={searchQuery}
            onChange={handleSearchChange}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
            sx={{ mb: 3 }}
          />

          <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: "medium" }}>
            {searchQuery ? "Search Results" : "Recent Recipients"}
          </Typography>

          {searchResults.length === 0 ? (
            <Typography
              color="text.secondary"
              sx={{ textAlign: "center", py: 3 }}
            >
              Type an e-mail address, phone number or PayNext ID to choose a
              recipient
            </Typography>
          ) : (
            <Grid container spacing={2}>
              {searchResults.map((user) => (
                <Grid item xs={12} sm={6} md={4} key={user.id}>
                  <Card
                    elevation={
                      formData.recipient && formData.recipient.id === user.id
                        ? 3
                        : 1
                    }
                    sx={{
                      cursor: "pointer",
                      borderRadius: 2,
                      border:
                        formData.recipient && formData.recipient.id === user.id
                          ? `2px solid ${theme.palette.primary.main}`
                          : "1px solid transparent",
                      transition: "all 0.2s",
                      "&:hover": {
                        transform: "translateY(-4px)",
                        boxShadow: 3,
                      },
                    }}
                    onClick={() => handleRecipientSelect(user)}
                  >
                    <CardContent
                      sx={{ display: "flex", alignItems: "center", p: 2 }}
                    >
                      <Avatar
                        sx={{
                          bgcolor:
                            formData.recipient &&
                            formData.recipient.id === user.id
                              ? "primary.main"
                              : "primary.light",
                          mr: 2,
                        }}
                      >
                        {user.avatar}
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography
                          variant="subtitle1"
                          sx={{ fontWeight: "medium" }}
                          noWrap
                        >
                          {user.name}
                        </Typography>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          noWrap
                        >
                          {user.email === user.name ? "" : user.email}
                        </Typography>
                      </Box>
                      {formData.recipient &&
                        formData.recipient.id === user.id && (
                          <CheckIcon
                            color="primary"
                            sx={{ ml: "auto", flexShrink: 0 }}
                          />
                        )}
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}

          {error && (
            <Alert severity="error" sx={{ mt: 3 }}>
              {error}
            </Alert>
          )}

          <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 3 }}>
            <Button
              variant="contained"
              onClick={handleNext}
              endIcon={<SendIcon />}
              disabled={!formData.recipient}
            >
              Continue
            </Button>
          </Box>
        </Box>
      ),
    },
    {
      label: "Enter Amount",
      description: "Specify how much money you want to send.",
      content: (
        <Box sx={{ mt: 2 }}>
          <TextField
            fullWidth
            label="Amount"
            name="amount"
            value={formData.amount}
            onChange={handleInputChange}
            variant="outlined"
            type="number"
            inputProps={{ min: "0.01", step: "0.01" }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">$</InputAdornment>
              ),
            }}
            sx={{ mb: 3 }}
          />

          <TextField
            fullWidth
            label="Add a note (optional)"
            name="note"
            value={formData.note}
            onChange={handleInputChange}
            variant="outlined"
            multiline
            rows={3}
            sx={{ mb: 3 }}
          />

          {error && (
            <Alert severity="error" sx={{ mb: 3 }}>
              {error}
            </Alert>
          )}

          <Box sx={{ display: "flex", justifyContent: "space-between", mt: 3 }}>
            <Button onClick={handleBack}>Back</Button>
            <Button
              variant="contained"
              onClick={handleNext}
              endIcon={<SendIcon />}
            >
              Continue
            </Button>
          </Box>
        </Box>
      ),
    },
    {
      label: "Select Payment Method",
      description: "Choose how you want to pay.",
      content: (
        <Box sx={{ mt: 2 }}>
          <FormControl component="fieldset" sx={{ width: "100%" }}>
            <FormLabel component="legend" sx={{ mb: 2 }}>
              Payment Methods
            </FormLabel>
            <RadioGroup
              name="paymentMethod"
              value={formData.paymentMethod}
              onChange={handleInputChange}
            >
              {paymentMethods.map((method) => (
                <Paper
                  key={method.id}
                  elevation={formData.paymentMethod === method.type ? 3 : 1}
                  sx={{
                    mb: 2,
                    borderRadius: 2,
                    border:
                      formData.paymentMethod === method.type
                        ? `2px solid ${theme.palette.primary.main}`
                        : "none",
                    transition: "all 0.2s",
                    "&:hover": {
                      transform: "translateY(-2px)",
                      boxShadow: 2,
                    },
                  }}
                >
                  <FormControlLabel
                    value={method.type}
                    control={<Radio />}
                    label={
                      <Box
                        sx={{ display: "flex", alignItems: "center", py: 1 }}
                      >
                        <Avatar sx={{ bgcolor: "primary.light", mr: 2 }}>
                          {method.icon}
                        </Avatar>
                        <Typography variant="subtitle1">
                          {method.name}
                        </Typography>
                      </Box>
                    }
                    sx={{ width: "100%", m: 0, p: 1 }}
                  />
                </Paper>
              ))}
            </RadioGroup>
          </FormControl>

          <Button
            variant="text"
            color="primary"
            sx={{ mt: 1, mb: 3 }}
            onClick={() => handlePaymentMethodSelect("new")}
          >
            + Add New Payment Method
          </Button>

          {error && (
            <Alert severity="error" sx={{ mb: 3 }}>
              {error}
            </Alert>
          )}

          <Box sx={{ display: "flex", justifyContent: "space-between", mt: 3 }}>
            <Button onClick={handleBack}>Back</Button>
            <Button
              variant="contained"
              onClick={handleNext}
              endIcon={<SendIcon />}
            >
              Continue
            </Button>
          </Box>
        </Box>
      ),
    },
    {
      label: "Review & Confirm",
      description: "Verify the payment details before sending.",
      content: (
        <Box sx={{ mt: 2 }}>
          <Paper elevation={1} sx={{ p: 3, borderRadius: 2, mb: 3 }}>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: "medium" }}>
              Payment Summary
            </Typography>

            <Grid container spacing={2}>
              <Grid item xs={4}>
                <Typography variant="body2" color="text.secondary">
                  Recipient
                </Typography>
              </Grid>
              <Grid item xs={8}>
                <Typography variant="body1" sx={{ fontWeight: "medium" }}>
                  {formData.recipient ? formData.recipient.name : ""}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {formData.recipient &&
                  formData.recipient.email !== formData.recipient.name
                    ? formData.recipient.email
                    : ""}
                </Typography>
              </Grid>

              <Grid item xs={12}>
                <Divider sx={{ my: 1 }} />
              </Grid>

              <Grid item xs={4}>
                <Typography variant="body2" color="text.secondary">
                  Amount
                </Typography>
              </Grid>
              <Grid item xs={8}>
                <Typography variant="body1" sx={{ fontWeight: "medium" }}>
                  {formData.amount
                    ? formatCurrency(parseFloat(formData.amount))
                    : "$0.00"}
                </Typography>
              </Grid>

              <Grid item xs={12}>
                <Divider sx={{ my: 1 }} />
              </Grid>

              <Grid item xs={4}>
                <Typography variant="body2" color="text.secondary">
                  Payment Method
                </Typography>
              </Grid>
              <Grid item xs={8}>
                <Typography variant="body1" sx={{ fontWeight: "medium" }}>
                  {paymentMethods.find((m) => m.type === formData.paymentMethod)
                    ?.name || ""}
                </Typography>
              </Grid>

              {formData.note && (
                <>
                  <Grid item xs={12}>
                    <Divider sx={{ my: 1 }} />
                  </Grid>

                  <Grid item xs={4}>
                    <Typography variant="body2" color="text.secondary">
                      Note
                    </Typography>
                  </Grid>
                  <Grid item xs={8}>
                    <Typography variant="body1">{formData.note}</Typography>
                  </Grid>
                </>
              )}
            </Grid>
          </Paper>

          {error && (
            <Alert severity="error" sx={{ mb: 3 }}>
              {error}
            </Alert>
          )}

          <Box sx={{ display: "flex", justifyContent: "space-between", mt: 3 }}>
            <Button onClick={handleBack} disabled={loading}>
              Back
            </Button>
            <Button
              variant="contained"
              color="primary"
              onClick={handleSubmit}
              disabled={loading}
              startIcon={
                loading ? <CircularProgress size={20} /> : <SendIcon />
              }
            >
              {loading ? "Processing..." : "Send Money"}
            </Button>
          </Box>
        </Box>
      ),
    },
  ];

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <AnimatedElement>
        <Typography
          variant="h4"
          component="h1"
          sx={{ mb: 4, fontWeight: "bold" }}
        >
          Send Money
        </Typography>
      </AnimatedElement>

      {result ? (
        <AnimatedElement animation="scaleUp">
          <Paper
            elevation={2}
            sx={{
              p: 4,
              borderRadius: 4,
              textAlign: "center",
            }}
          >
            <Avatar
              sx={{
                bgcolor: outcome.color,
                width: 80,
                height: 80,
                mx: "auto",
                mb: 3,
              }}
            >
              <CheckIcon sx={{ fontSize: 40 }} />
            </Avatar>

            <Typography variant="h5" sx={{ fontWeight: "bold", mb: 2 }}>
              {outcome.title}
            </Typography>

            <Typography variant="body1" sx={{ mb: 3 }}>
              {outcome.message(
                formatCurrency(parseFloat(formData.amount)),
                formData.recipient.name,
              )}
            </Typography>

            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                gap: 2,
                mt: 4,
                flexWrap: "wrap",
              }}
            >
              <Button variant="outlined" onClick={() => navigate("/dashboard")}>
                Back to Dashboard
              </Button>
              <Button
                variant="contained"
                onClick={() => {
                  setResult(null);
                  setActiveStep(0);
                  setFormData({
                    recipient: "",
                    amount: "",
                    paymentMethod: "card",
                    note: "",
                  });
                  setSearchQuery("");
                }}
              >
                Send Another Payment
              </Button>
            </Box>
          </Paper>
        </AnimatedElement>
      ) : (
        <AnimatedElement animation="fadeInUp">
          <Paper
            elevation={2}
            sx={{
              p: 3,
              borderRadius: 4,
            }}
          >
            <Stepper activeStep={activeStep} orientation="vertical">
              {steps.map((step) => (
                <Step key={step.label}>
                  <StepLabel>
                    <Typography
                      variant="subtitle1"
                      sx={{ fontWeight: "medium" }}
                    >
                      {step.label}
                    </Typography>
                  </StepLabel>
                  <StepContent>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mb: 2 }}
                    >
                      {step.description}
                    </Typography>
                    {step.content}
                  </StepContent>
                </Step>
              ))}
            </Stepper>
          </Paper>
        </AnimatedElement>
      )}
    </Container>
  );
};

export default SendMoney;
