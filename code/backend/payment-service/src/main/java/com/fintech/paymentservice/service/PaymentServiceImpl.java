package com.fintech.paymentservice.service;

import com.fintech.paymentservice.client.NotificationClient;
import com.fintech.paymentservice.client.UserClient;
import com.fintech.paymentservice.dto.UserDTO;
import com.fintech.paymentservice.model.NotificationRequest;
import com.fintech.paymentservice.model.Payment;
import com.fintech.paymentservice.model.PaymentMethod;
import com.fintech.paymentservice.model.PaymentRequest;
import com.fintech.paymentservice.repository.PaymentMethodRepository;
import com.fintech.paymentservice.repository.PaymentRepository;
import com.fintech.paymentservice.repository.PaymentRequestRepository;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Service
@Slf4j
@Transactional
public class PaymentServiceImpl implements PaymentService {

  @Autowired private PaymentRepository paymentRepository;

  @Autowired private PaymentMethodRepository paymentMethodRepository;

  @Autowired private PaymentRequestRepository paymentRequestRepository;

  @Autowired private NotificationClient notificationClient;

  @Autowired private UserClient userClient;

  @Autowired private RiskAssessmentService riskAssessmentService;

  @Override
  public Payment processPayment(Payment payment) {
    if (payment.getAmount() == null || payment.getAmount().signum() <= 0) {
      throw new IllegalArgumentException("Payment amount must be greater than zero");
    }
    // Server-controlled fields: a client must not overwrite a payment or choose its outcome.
    payment.setId(null);
    payment.setPaymentDate(LocalDateTime.now());
    riskAssessmentService.assess(payment, paymentRepository.findByUserId(payment.getUserId()));

    Payment savedPayment = paymentRepository.save(payment);
    notifyUser(savedPayment);
    return savedPayment;
  }

  @Override
  public Payment reviewPayment(Long id, boolean approved, String reviewer) {
    Payment payment = paymentRepository.findById(id).orElse(null);
    if (payment == null) {
      return null;
    }
    if (!RiskAssessmentService.UNDER_REVIEW.equals(payment.getStatus())) {
      throw new IllegalArgumentException("Only payments under review can be reviewed");
    }
    payment.setStatus(approved ? RiskAssessmentService.PENDING : RiskAssessmentService.DECLINED);
    Payment saved = paymentRepository.save(payment);
    riskAssessmentService.recordReview(saved, approved, reviewer);
    notifyUser(saved);
    return saved;
  }

  private void notifyUser(Payment payment) {
    String subject = "PayNext - Payment Confirmation";
    String outcome = " has been processed successfully.";
    if (RiskAssessmentService.DECLINED.equals(payment.getStatus())) {
      subject = "PayNext - Payment Declined";
      outcome = " was declined.";
    } else if (RiskAssessmentService.UNDER_REVIEW.equals(payment.getStatus())) {
      subject = "PayNext - Payment Under Review";
      outcome = " is being reviewed.";
    }
    try {
      NotificationRequest notificationRequest =
          new NotificationRequest(
              resolveRecipientEmail(payment.getUserId()),
              "Your payment of "
                  + payment.getAmount()
                  + outcome
                  + " Reference ID: "
                  + payment.getId());
      notificationRequest.setSubject(subject);
      notificationClient.sendNotification(notificationRequest);
    } catch (Exception e) {
      log.warn(
          "Failed to send payment notification for payment id {}: {}",
          payment.getId(),
          e.getMessage());
    }
  }

  @Override
  @Transactional(readOnly = true)
  public List<Payment> getAllPayments() {
    return paymentRepository.findAll();
  }

  @Override
  @Transactional(readOnly = true)
  public Payment getPaymentById(Long id) {
    Optional<Payment> payment = paymentRepository.findById(id);
    return payment.orElse(null);
  }

  @Override
  @Transactional(readOnly = true)
  public List<Payment> getPaymentsByUserId(Long userId) {
    return paymentRepository.findByUserId(userId);
  }

  @Override
  @Transactional(readOnly = true)
  public BigDecimal getBalanceForUser(Long userId) {
    if (userId == null) {
      return BigDecimal.ZERO;
    }
    return paymentRepository.findByUserId(userId).stream()
        .filter(p -> !RiskAssessmentService.DECLINED.equals(p.getStatus()))
        .filter(p -> !RiskAssessmentService.UNDER_REVIEW.equals(p.getStatus()))
        .map(Payment::getAmount)
        .filter(amount -> amount != null)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  @Override
  @Transactional(readOnly = true)
  public List<PaymentMethod> getPaymentMethods(Long userId) {
    return paymentMethodRepository.findByUserId(userId);
  }

  @Override
  public PaymentMethod addPaymentMethod(Long userId, PaymentMethod method) {
    method.setUserId(userId);
    return paymentMethodRepository.save(method);
  }

  @Override
  public PaymentRequest createPaymentRequest(Long userId, PaymentRequest request) {
    if (request.getAmount() == null || request.getAmount().signum() <= 0) {
      throw new IllegalArgumentException("Amount must be greater than zero");
    }
    request.setId(null);
    request.setUserId(userId);
    if (request.getStatus() == null || request.getStatus().isBlank()) {
      request.setStatus("PENDING");
    }
    return paymentRequestRepository.save(request);
  }

  @Override
  public List<PaymentRequest> getPaymentRequests(Long userId) {
    return paymentRequestRepository.findByUserId(userId);
  }

  /** The caller's token, which user-service requires in order to release an email address. */
  private String currentAuthorization() {
    RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
    return attributes instanceof ServletRequestAttributes servlet
        ? servlet.getRequest().getHeader("Authorization")
        : null;
  }

  private String resolveRecipientEmail(Long userId) {
    try {
      UserDTO user = userClient.getUserById(userId, currentAuthorization());
      if (user != null && user.getEmail() != null && !user.getEmail().isBlank()) {
        return user.getEmail();
      }
    } catch (Exception e) {
      log.warn("Could not fetch user email for userId {}: {}", userId, e.getMessage());
    }
    return String.valueOf(userId);
  }
}
