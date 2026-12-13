package com.fintech.paymentservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.fintech.paymentservice.client.CategorizationClient;
import com.fintech.paymentservice.client.FraudDetectionClient;
import com.fintech.paymentservice.model.Payment;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class RiskAssessmentServiceTest {

  @Mock private FraudDetectionClient fraudClient;
  @Mock private CategorizationClient categorizationClient;

  @InjectMocks private RiskAssessmentService service;

  private Payment payment;

  @BeforeEach
  void setUp() {
    payment = new Payment(100L, new BigDecimal("100.00"), LocalDateTime.now(), null);
  }

  private void fraudReturns(String status) {
    when(fraudClient.analyze(any()))
        .thenReturn(new FraudDetectionClient.Analysis(0.5, "MEDIUM", status));
  }

  @Test
  void approvedPayment_shouldStayPending() {
    fraudReturns("APPROVED");

    service.assess(payment, List.of());

    assertEquals("PENDING", payment.getStatus());
    assertEquals("APPROVED", payment.getFraudStatus());
  }

  @Test
  void declinedPayment_shouldBeDeclined() {
    fraudReturns("DECLINED");

    service.assess(payment, List.of());

    assertEquals("DECLINED", payment.getStatus());
  }

  @Test
  void unavailableFraudService_shouldHoldByDefault() {
    when(fraudClient.analyze(any())).thenThrow(new RuntimeException("down"));

    service.assess(payment, List.of());

    assertEquals("UNDER_REVIEW", payment.getStatus());
    assertEquals("UNAVAILABLE", payment.getFraudStatus());
  }

  @Test
  void categorization_shouldSetCategory() {
    fraudReturns("APPROVED");
    payment.setRecipient("Grocery Store");
    when(categorizationClient.categorize(any()))
        .thenReturn(new CategorizationClient.Category("Food"));

    service.assess(payment, List.of());

    assertEquals("Food", payment.getCategory());
  }

  @Test
  void largeApprovedPayment_shouldBeHeld() {
    fraudReturns("APPROVED");
    payment.setAmount(new BigDecimal("10000.00"));

    service.assess(payment, List.of());

    assertEquals("UNDER_REVIEW", payment.getStatus());
  }

  @Test
  void largeDeclinedPayment_shouldStayDeclined() {
    fraudReturns("DECLINED");
    payment.setAmount(new BigDecimal("50000.00"));

    service.assess(payment, List.of());

    assertEquals("DECLINED", payment.getStatus());
  }
}
