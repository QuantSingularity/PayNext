import {
  ArrowDownward as ArrowDownwardIcon,
  ArrowUpward as ArrowUpwardIcon,
  FilterList as FilterListIcon,
} from "@mui/icons-material";
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import {
  AnimatedElement,
  StaggeredList,
} from "../components/AnimationComponents";
import { paymentService } from "../services/api";
import { toCsv, toTransactions } from "../services/paymentMapper";

const TransactionHistory = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchTransactions = async () => {
      setLoading(true);
      setError("");
      try {
        const payments = await paymentService.getPaymentHistory();
        setTransactions(toTransactions(payments));
      } catch (err) {
        console.error("Failed to load transactions:", err);
        setError("Failed to load transactions. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, []);

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);

  const formatDate = (dateString) =>
    new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateString));

  const filteredTransactions = transactions.filter((tx) => {
    if (filter === "all") return true;
    if (filter === "accepted") return tx.rawStatus === "PENDING";
    if (filter === "review") return tx.rawStatus === "UNDER_REVIEW";
    if (filter === "declined") return tx.rawStatus === "DECLINED";
    return true;
  });

  const totalSent = transactions
    .filter((tx) => tx.rawStatus === "PENDING")
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalHeld = transactions
    .filter((tx) => tx.rawStatus === "UNDER_REVIEW")
    .reduce((sum, tx) => sum + tx.amount, 0);

  const declinedCount = transactions.filter(
    (tx) => tx.rawStatus === "DECLINED",
  ).length;

  const exportCsv = () => {
    const blob = new Blob([toCsv(filteredTransactions)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "paynext-transactions.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <AnimatedElement>
        <Typography
          variant="h4"
          component="h1"
          sx={{ mb: 4, fontWeight: "bold" }}
        >
          Transaction History
        </Typography>
      </AnimatedElement>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={4}>
          <AnimatedElement animation="fadeInUp" delay={0.1}>
            <Paper
              elevation={2}
              sx={{
                p: 3,
                borderRadius: 4,
                background: "linear-gradient(135deg, #2e7d32 0%, #1b5e20 100%)",
                color: "white",
              }}
            >
              <Typography variant="body2" sx={{ opacity: 0.85, mb: 1 }}>
                Total Sent
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold" }}>
                {formatCurrency(totalSent)}
              </Typography>
            </Paper>
          </AnimatedElement>
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <AnimatedElement animation="fadeInUp" delay={0.2}>
            <Paper
              elevation={2}
              sx={{
                p: 3,
                borderRadius: 4,
                background: "linear-gradient(135deg, #c62828 0%, #b71c1c 100%)",
                color: "white",
              }}
            >
              <Typography variant="body2" sx={{ opacity: 0.85, mb: 1 }}>
                Held for Review
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold" }}>
                {formatCurrency(totalHeld)}
              </Typography>
            </Paper>
          </AnimatedElement>
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <AnimatedElement animation="fadeInUp" delay={0.3}>
            <Paper
              elevation={2}
              sx={{
                p: 3,
                borderRadius: 4,
                background: "linear-gradient(135deg, #1565c0 0%, #0d47a1 100%)",
                color: "white",
              }}
            >
              <Typography variant="body2" sx={{ opacity: 0.85, mb: 1 }}>
                Declined
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold" }}>
                {declinedCount}
              </Typography>
            </Paper>
          </AnimatedElement>
        </Grid>
      </Grid>

      <AnimatedElement animation="fadeInUp" delay={0.2}>
        <Paper elevation={2} sx={{ p: 3, borderRadius: 4 }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mb: 3,
              flexWrap: "wrap",
              gap: 2,
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: "medium" }}>
              All Transactions
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <FilterListIcon color="action" />
              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel id="transaction-filter-label">Filter</InputLabel>
                <Select
                  labelId="transaction-filter-label"
                  id="transaction-filter"
                  value={filter}
                  label="Filter"
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="accepted">Accepted</MenuItem>
                  <MenuItem value="review">Under review</MenuItem>
                  <MenuItem value="declined">Declined</MenuItem>
                </Select>
              </FormControl>
              <Button
                size="small"
                variant="outlined"
                onClick={exportCsv}
                disabled={filteredTransactions.length === 0}
              >
                Export CSV
              </Button>
            </Box>
          </Box>

          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
              <CircularProgress />
            </Box>
          ) : error ? (
            <Box sx={{ textAlign: "center", py: 6 }}>
              <Typography color="error">{error}</Typography>
              <Button sx={{ mt: 2 }} onClick={() => window.location.reload()}>
                Retry
              </Button>
            </Box>
          ) : filteredTransactions.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 6 }}>
              <Typography color="text.secondary">
                No transactions found
              </Typography>
            </Box>
          ) : (
            <StaggeredList staggerDelay={0.05}>
              {filteredTransactions.map((transaction) => (
                <Card
                  key={transaction.id}
                  elevation={0}
                  sx={{
                    mb: 2,
                    borderRadius: 2,
                    border: "1px solid",
                    borderColor: "divider",
                    transition: "transform 0.2s, box-shadow 0.2s",
                    "&:hover": {
                      transform: "translateY(-2px)",
                      boxShadow: 2,
                    },
                  }}
                >
                  <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
                    <Grid container alignItems="center" spacing={2}>
                      <Grid item>
                        <Avatar
                          sx={{
                            bgcolor:
                              transaction.type === "incoming"
                                ? "success.light"
                                : "error.light",
                            width: 40,
                            height: 40,
                          }}
                        >
                          {transaction.type === "incoming" ? (
                            <ArrowDownwardIcon />
                          ) : (
                            <ArrowUpwardIcon />
                          )}
                        </Avatar>
                      </Grid>
                      <Grid item xs>
                        <Typography
                          variant="subtitle1"
                          sx={{ fontWeight: "medium" }}
                        >
                          {transaction.description}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {transaction.type === "incoming"
                            ? `From: ${transaction.sender}`
                            : `To: ${transaction.recipient}`}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatDate(transaction.date)}
                        </Typography>
                      </Grid>
                      <Grid item sx={{ textAlign: "right" }}>
                        <Typography
                          variant="subtitle1"
                          sx={{
                            fontWeight: "bold",
                            color:
                              transaction.type === "incoming"
                                ? "success.main"
                                : "error.main",
                          }}
                        >
                          {transaction.type === "incoming" ? "+" : "-"}
                          {formatCurrency(transaction.amount)}
                        </Typography>
                        <Chip
                          label={transaction.status}
                          size="small"
                          color={
                            transaction.rawStatus === "PENDING"
                              ? "success"
                              : transaction.rawStatus === "DECLINED"
                                ? "error"
                                : "warning"
                          }
                          sx={{ mt: 0.5 }}
                        />
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              ))}
            </StaggeredList>
          )}
        </Paper>
      </AnimatedElement>
    </Container>
  );
};

export default TransactionHistory;
