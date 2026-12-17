package com.fintech.paymentservice.service;

import com.fintech.paymentservice.client.CategorizationClient;
import com.fintech.paymentservice.client.FraudDetectionClient;
import com.fintech.paymentservice.model.Payment;
import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/** Enriches a new payment with the results of the ML services before it is saved. */
@Service
@Slf4j
public class RiskAssessmentService {

  static final String PENDING = "PENDING";
  static final String UNDER_REVIEW = "UNDER_REVIEW";
  static final String DECLINED = "DECLINED";
  static final String UNAVAILABLE = "UNAVAILABLE";

  @Autowired private FraudDetectionClient fraudClient;

  @Autowired private CategorizationClient categorizationClient;

  @Value("${ml.fraud.enabled:true}")
  private boolean fraudEnabled = true;

  /** When true, payments proceed if the fraud service cannot be reached. Default is to hold. */
  @Value("${ml.fraud.fail-open:false}")
  private boolean failOpen;

  @Value("${ml.categorization.enabled:true}")
  private boolean categorizationEnabled = true;

  /**
   * Payments of at least this amount are held for review whatever the model says. Zero disables.
   */
  @Value("${ml.fraud.review-amount:10000}")
  private BigDecimal reviewAmount = new BigDecimal("10000");

  /** Sets category, fraud fields and status. History is the user's earlier payments. */
  public void assess(Payment payment, List<Payment> history) {
    payment.setCategory(categorize(payment));
    payment.setStatus(PENDING);
    if (fraudEnabled) {
      screen(payment, history);
    }
    if (reviewAmount.signum() > 0
        && payment.getAmount().compareTo(reviewAmount) >= 0
        && !DECLINED.equals(payment.getStatus())) {
      payment.setStatus(UNDER_REVIEW);
    }
  }

  private void screen(Payment payment, List<Payment> history) {

    String reference = "PAY-" + UUID.randomUUID();
    payment.setFraudReference(reference);
    try {
      FraudDetectionClient.Analysis analysis =
          fraudClient.analyze(toRequest(reference, payment, history));
      if (analysis == null || analysis.fraudStatus() == null) {
        throw new IllegalStateException("Empty response from fraud service");
      }
      payment.setFraudStatus(analysis.fraudStatus());
      payment.setRiskScore(analysis.riskScore());
      switch (analysis.fraudStatus()) {
        case "APPROVED" -> payment.setStatus(PENDING);
        case DECLINED -> payment.setStatus(DECLINED);
        default -> payment.setStatus(UNDER_REVIEW);
      }
    } catch (Exception e) {
      log.error("Fraud check failed for {}: {}", reference, e.getMessage());
      payment.setFraudStatus(UNAVAILABLE);
      payment.setStatus(failOpen ? PENDING : UNDER_REVIEW);
    }
  }

  /** Passes an analyst decision back to the fraud service. Best effort. */
  public void recordReview(Payment payment, boolean approved, String reviewer) {
    if (payment.getFraudReference() == null || UNAVAILABLE.equals(payment.getFraudStatus())) {
      return;
    }
    try {
      fraudClient.review(payment.getFraudReference(), !approved, reviewer);
    } catch (Exception e) {
      log.warn("Could not record review for {}: {}", payment.getFraudReference(), e.getMessage());
    }
  }

  private String categorize(Payment payment) {
    if (!categorizationEnabled
        || (isBlank(payment.getRecipient()) && isBlank(payment.getDescription()))) {
      return null;
    }
    try {
      CategorizationClient.Category category =
          categorizationClient.categorize(
              new CategorizationClient.CategorizationRequest(
                  orEmpty(payment.getRecipient()), orEmpty(payment.getDescription())));
      return category == null ? null : category.predictedCategory();
    } catch (Exception e) {
      log.warn("Categorization unavailable: {}", e.getMessage());
      return null;
    }
  }

  private FraudDetectionClient.AnalysisRequest toRequest(
      String reference, Payment payment, List<Payment> history) {
    HttpServletRequest request = currentRequest();
    LocalDateTime now = payment.getPaymentDate();
    List<Payment> week = since(history, now.minusDays(7));
    List<Payment> day = since(week, now.minusDays(1));
    double secondsSinceLast =
        history.stream()
            .map(Payment::getPaymentDate)
            .filter(date -> date != null)
            .max(LocalDateTime::compareTo)
            .map(last -> (double) Math.max(0, Duration.between(last, now).getSeconds()))
            .orElse(0.0);

    return new FraudDetectionClient.AnalysisRequest(
        reference,
        String.valueOf(payment.getUserId()),
        payment.getAmount().doubleValue(),
        now.toString(),
        payment.getRecipient(),
        payment.getCategory(),
        isBlank(payment.getType()) ? "transfer" : payment.getType(),
        secondsSinceLast,
        average(day),
        day.size(),
        average(week),
        week.size(),
        clientIp(request),
        header(request, "X-Device-Id"),
        header(request, "X-Client-Country"),
        header(request, "X-Client-City"));
  }

  /** The HTTP request being served, or null outside a web request (for example in unit tests). */
  private static HttpServletRequest currentRequest() {
    RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
    return attributes instanceof ServletRequestAttributes servlet ? servlet.getRequest() : null;
  }

  private static String header(HttpServletRequest request, String name) {
    if (request == null) {
      return null;
    }
    String value = request.getHeader(name);
    return isBlank(value) ? null : value.trim();
  }

  /** Last address of X-Forwarded-For (the one appended by the trusted gateway), else the peer. */
  private static String clientIp(HttpServletRequest request) {
    if (request == null) {
      return null;
    }
    String forwarded = header(request, "X-Forwarded-For");
    if (forwarded != null) {
      String[] parts = forwarded.split(",");
      return parts[parts.length - 1].trim();
    }
    return request.getRemoteAddr();
  }

  private static List<Payment> since(List<Payment> payments, LocalDateTime cutoff) {
    return payments.stream()
        .filter(p -> p.getPaymentDate() != null && p.getPaymentDate().isAfter(cutoff))
        .toList();
  }

  private static double average(List<Payment> payments) {
    return payments.stream()
        .filter(p -> p.getAmount() != null)
        .mapToDouble(p -> p.getAmount().doubleValue())
        .average()
        .orElse(0.0);
  }

  private static boolean isBlank(String value) {
    return value == null || value.isBlank();
  }

  private static String orEmpty(String value) {
    return value == null ? "" : value;
  }
}
