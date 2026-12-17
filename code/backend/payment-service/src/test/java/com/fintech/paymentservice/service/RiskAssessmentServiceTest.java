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
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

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

  @AfterEach
  void clearRequest() {
    RequestContextHolder.resetRequestAttributes();
  }

  @Test
  void clientContext_shouldBeForwardedToFraudService() {
    fraudReturns("APPROVED");
    MockHttpServletRequest request = new MockHttpServletRequest();
    request.addHeader("X-Forwarded-For", "198.51.100.9, 203.0.113.7");
    request.addHeader("X-Device-Id", "device-123");
    request.addHeader("X-Client-Country", "HU");
    RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));

    service.assess(payment, List.of());

    ArgumentCaptor<FraudDetectionClient.AnalysisRequest> captor =
        ArgumentCaptor.forClass(FraudDetectionClient.AnalysisRequest.class);
    verify(fraudClient).analyze(captor.capture());
    assertEquals("203.0.113.7", captor.getValue().ipAddress());
    assertEquals("device-123", captor.getValue().deviceFingerprint());
    assertEquals("HU", captor.getValue().locationCountry());
    assertNull(captor.getValue().locationCity());
  }

  @Test
  void noRequest_shouldSendNoClientContext() {
    fraudReturns("APPROVED");

    service.assess(payment, List.of());

    ArgumentCaptor<FraudDetectionClient.AnalysisRequest> captor =
        ArgumentCaptor.forClass(FraudDetectionClient.AnalysisRequest.class);
    verify(fraudClient).analyze(captor.capture());
    assertNull(captor.getValue().ipAddress());
    assertNull(captor.getValue().deviceFingerprint());
  }
}
