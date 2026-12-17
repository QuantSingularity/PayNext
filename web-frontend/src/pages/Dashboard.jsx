import {
  AccountBalance as AccountBalanceIcon,
  ArrowDownward as ArrowDownwardIcon,
  ArrowUpward as ArrowUpwardIcon,
  AttachMoney as AttachMoneyIcon,
  CreditCard as CreditCardIcon,
  History as HistoryIcon,
  Refresh as RefreshIcon,
  Send as SendIcon,
  TrendingUp as TrendingUpIcon,
} from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Grid,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Paper,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AnimatedElement,
  StaggeredList,
} from "../components/AnimationComponents";
import { paymentService } from "../services/api";
import { summarize, toTransactions } from "../services/paymentMapper";

const Dashboard = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const navigate = useNavigate();

  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    monthlySpending: 0,
    heldForReview: 0,
    pendingTransactions: 0,
  });

  const fetchDashboardData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const [balanceData, payments] = await Promise.all([
        paymentService.getBalance(),
        paymentService.getPaymentHistory(),
      ]);

      const all = toTransactions(payments);
      setBalance(Number(balanceData.balance) || 0);
      setTransactions(all.slice(0, 5));
      setStats(summarize(all));
      setError(null);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      setError("Could not load your account data. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  };

  const handleSendMoney = () => {
    navigate("/send-money");
  };

  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "60vh",
        }}
      >
        <CircularProgress size={48} />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <AnimatedElement>
        <Typography
          variant="h4"
          component="h1"
          sx={{ mb: 4, fontWeight: "bold" }}
        >
          Dashboard
        </Typography>
      </AnimatedElement>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} role="alert">
          {error}
        </Alert>
      )}

      <Grid container spacing={4}>
        <Grid item xs={12} md={6} lg={4}>
          <AnimatedElement animation="fadeInUp" delay={0.1}>
            <Paper
              elevation={2}
              sx={{
                p: 3,
                height: "100%",
                borderRadius: 4,
                background: "linear-gradient(135deg, #1976d2 0%, #1565c0 100%)",
                color: "white",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  mb: 2,
                }}
              >
                <Typography variant="h6" sx={{ fontWeight: "medium" }}>
                  Total Sent
                </Typography>
                <IconButton
                  size="small"
                  sx={{ color: "white" }}
                  onClick={() => fetchDashboardData(true)}
                  disabled={refreshing}
                >
                  {refreshing ? (
                    <CircularProgress size={18} sx={{ color: "white" }} />
                  ) : (
                    <RefreshIcon />
                  )}
                </IconButton>
              </Box>

              <Typography variant="h3" sx={{ fontWeight: "bold", mb: 3 }}>
                {formatCurrency(balance)}
              </Typography>

              <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
                <Button
                  variant="contained"
                  color="secondary"
                  startIcon={<SendIcon />}
                  onClick={handleSendMoney}
                  sx={{
                    py: 1,
                    px: 2,
                    borderRadius: 8,
                    backgroundColor: "rgba(255, 255, 255, 0.2)",
                    "&:hover": {
                      backgroundColor: "rgba(255, 255, 255, 0.3)",
                    },
                  }}
                >
                  Send Money
                </Button>
                <Button
                  variant="outlined"
                  sx={{
                    py: 1,
                    px: 2,
                    borderRadius: 8,
                    color: "white",
                    borderColor: "rgba(255, 255, 255, 0.5)",
                    "&:hover": {
                      borderColor: "white",
                      backgroundColor: "rgba(255, 255, 255, 0.1)",
                    },
                  }}
                >
                  Add Funds
                </Button>
              </Box>
            </Paper>
          </AnimatedElement>
        </Grid>

        <Grid item xs={12} md={6} lg={8}>
          <AnimatedElement animation="fadeInUp" delay={0.2}>
            <Paper
              elevation={2}
              sx={{
                p: 3,
                height: "100%",
                borderRadius: 4,
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: "medium", mb: 3 }}>
                Quick Stats
              </Typography>

              <Grid container spacing={3}>
                <Grid item xs={12} sm={4}>
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                    }}
                  >
                    <Avatar
                      sx={{
                        bgcolor: "error.light",
                        mb: 1,
                        width: 56,
                        height: 56,
                      }}
                    >
                      <TrendingUpIcon />
                    </Avatar>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      gutterBottom
                    >
                      Monthly Spending
                    </Typography>
                    <Typography variant="h6" sx={{ fontWeight: "bold" }}>
                      {formatCurrency(stats.monthlySpending)}
                    </Typography>
                  </Box>
                </Grid>

                <Grid item xs={12} sm={4}>
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                    }}
                  >
                    <Avatar
                      sx={{
                        bgcolor: "success.light",
                        mb: 1,
                        width: 56,
                        height: 56,
                      }}
                    >
                      <AttachMoneyIcon />
                    </Avatar>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      gutterBottom
                    >
                      Held for Review
                    </Typography>
                    <Typography variant="h6" sx={{ fontWeight: "bold" }}>
                      {stats.heldForReview}
                    </Typography>
                  </Box>
                </Grid>

                <Grid item xs={12} sm={4}>
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                    }}
                  >
                    <Avatar
                      sx={{
                        bgcolor: "warning.light",
                        mb: 1,
                        width: 56,
                        height: 56,
                      }}
                    >
                      <HistoryIcon />
                    </Avatar>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      gutterBottom
                    >
                      Accepted Payments
                    </Typography>
                    <Typography variant="h6" sx={{ fontWeight: "bold" }}>
                      {stats.pendingTransactions}
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Paper>
          </AnimatedElement>
        </Grid>

        <Grid item xs={12}>
          <AnimatedElement animation="fadeInUp" delay={0.3}>
            <Paper
              elevation={2}
              sx={{
                p: 3,
                borderRadius: 4,
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  mb: 3,
                }}
              >
                <Typography variant="h6" sx={{ fontWeight: "medium" }}>
                  Recent Transactions
                </Typography>
                <Button
                  endIcon={<HistoryIcon />}
                  size="small"
                  onClick={() => navigate("/transactions")}
                >
                  View All
                </Button>
              </Box>

              <StaggeredList staggerDelay={0.1}>
                {transactions.map((transaction) => (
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
                        </Grid>

                        <Grid item>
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
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            align="right"
                          >
                            {formatDate(transaction.date)}
                          </Typography>
                        </Grid>
                      </Grid>
                    </CardContent>
                  </Card>
                ))}
              </StaggeredList>
            </Paper>
          </AnimatedElement>
        </Grid>

        <Grid item xs={12} md={6}>
          <AnimatedElement animation="fadeInLeft" delay={0.4}>
            <Paper
              elevation={2}
              sx={{
                p: 3,
                borderRadius: 4,
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: "medium", mb: 3 }}>
                Payment Methods
              </Typography>

              <List disablePadding>
                <ListItem
                  sx={{
                    p: 2,
                    mb: 2,
                    borderRadius: 2,
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <ListItemIcon>
                    <Avatar sx={{ bgcolor: "primary.light" }}>
                      <CreditCardIcon />
                    </Avatar>
                  </ListItemIcon>
                  <ListItemText
                    primary="Visa ending in 4242"
                    secondary="Expires 04/2028"
                  />
                  <Chip label="Default" size="small" color="primary" />
                </ListItem>

                <ListItem
                  sx={{
                    p: 2,
                    mb: 2,
                    borderRadius: 2,
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <ListItemIcon>
                    <Avatar sx={{ bgcolor: "secondary.light" }}>
                      <AccountBalanceIcon />
                    </Avatar>
                  </ListItemIcon>
                  <ListItemText
                    primary="Bank Account"
                    secondary="Chase ****6789"
                  />
                </ListItem>

                <Box sx={{ textAlign: "center", mt: 3 }}>
                  <Button
                    variant="outlined"
                    color="primary"
                    sx={{ borderRadius: 8 }}
                  >
                    Add Payment Method
                  </Button>
                </Box>
              </List>
            </Paper>
          </AnimatedElement>
        </Grid>

        <Grid item xs={12} md={6}>
          <AnimatedElement animation="fadeInRight" delay={0.5}>
            <Paper
              elevation={2}
              sx={{
                p: 3,
                borderRadius: 4,
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: "medium", mb: 3 }}>
                Quick Actions
              </Typography>

              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<SendIcon />}
                    onClick={handleSendMoney}
                    sx={{
                      p: isMobile ? 1.5 : 2,
                      height: "100%",
                      borderRadius: 2,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                    }}
                  >
                    <Typography variant="body1" sx={{ mt: 1 }}>
                      Send Money
                    </Typography>
                  </Button>
                </Grid>

                <Grid item xs={6}>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<HistoryIcon />}
                    onClick={() => navigate("/transactions")}
                    sx={{
                      p: isMobile ? 1.5 : 2,
                      height: "100%",
                      borderRadius: 2,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                    }}
                  >
                    <Typography variant="body1" sx={{ mt: 1 }}>
                      Transaction History
                    </Typography>
                  </Button>
                </Grid>

                <Grid item xs={6}>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<CreditCardIcon />}
                    sx={{
                      p: isMobile ? 1.5 : 2,
                      height: "100%",
                      borderRadius: 2,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                    }}
                  >
                    <Typography variant="body1" sx={{ mt: 1 }}>
                      Manage Cards
                    </Typography>
                  </Button>
                </Grid>

                <Grid item xs={6}>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<AccountBalanceIcon />}
                    sx={{
                      p: isMobile ? 1.5 : 2,
                      height: "100%",
                      borderRadius: 2,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                    }}
                  >
                    <Typography variant="body1" sx={{ mt: 1 }}>
                      Bank Accounts
                    </Typography>
                  </Button>
                </Grid>
              </Grid>
            </Paper>
          </AnimatedElement>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Dashboard;
