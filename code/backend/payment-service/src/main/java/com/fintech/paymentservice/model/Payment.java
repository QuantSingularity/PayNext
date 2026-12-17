package com.fintech.paymentservice.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payments")
public class Payment {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private Long userId;

  @Column(nullable = false)
  private BigDecimal amount;

  @Column(nullable = false)
  private LocalDateTime paymentDate;

  @Column(nullable = false)
  private String status;

  @Column private String recipient;

  @Column private String description;

  @Column private String type;

  @JsonProperty(access = JsonProperty.Access.READ_ONLY)
  @Column
  private String category;

  // Fraud details stay server side so that scoring cannot be probed by clients.
  @JsonIgnore @Column private String fraudStatus;

  @JsonIgnore @Column private Double riskScore;

  @JsonIgnore @Column private String fraudReference;

  public Payment() {}

  public Payment(Long userId, BigDecimal amount, LocalDateTime paymentDate, String status) {
    this.userId = userId;
    this.amount = amount;
    this.paymentDate = paymentDate;
    this.status = status;
  }

  public Long getId() {
    return id;
  }

  public void setId(Long id) {
    this.id = id;
  }

  public Long getUserId() {
    return userId;
  }

  public void setUserId(Long userId) {
    this.userId = userId;
  }

  public BigDecimal getAmount() {
    return amount;
  }

  public void setAmount(BigDecimal amount) {
    this.amount = amount;
  }

  public LocalDateTime getPaymentDate() {
    return paymentDate;
  }

  public void setPaymentDate(LocalDateTime paymentDate) {
    this.paymentDate = paymentDate;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }

  public String getRecipient() {
    return recipient;
  }

  public void setRecipient(String recipient) {
    this.recipient = recipient;
  }

  public String getDescription() {
    return description;
  }

  public void setDescription(String description) {
    this.description = description;
  }

  public String getType() {
    return type;
  }

  public void setType(String type) {
    this.type = type;
  }

  public String getCategory() {
    return category;
  }

  public void setCategory(String category) {
    this.category = category;
  }

  public String getFraudStatus() {
    return fraudStatus;
  }

  public void setFraudStatus(String fraudStatus) {
    this.fraudStatus = fraudStatus;
  }

  public Double getRiskScore() {
    return riskScore;
  }

  public void setRiskScore(Double riskScore) {
    this.riskScore = riskScore;
  }

  public String getFraudReference() {
    return fraudReference;
  }

  public void setFraudReference(String fraudReference) {
    this.fraudReference = fraudReference;
  }

  @Override
  public String toString() {
    return "Payment{"
        + "id="
        + id
        + ", userId="
        + userId
        + ", amount="
        + amount
        + ", paymentDate="
        + paymentDate
        + ", status='"
        + status
        + '\''
        + '}';
  }
}
