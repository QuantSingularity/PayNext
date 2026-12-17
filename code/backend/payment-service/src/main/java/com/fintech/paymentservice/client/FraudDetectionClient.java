package com.fintech.paymentservice.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;

/** Client for the Python fraud-detection-service. */
@FeignClient(name = "fraud-detection", url = "${ml.fraud.url:http://localhost:9001}")
public interface FraudDetectionClient {

  @PostMapping("/api/fraud-detection/analyze")
  Analysis analyze(@RequestBody AnalysisRequest request);

  @PostMapping("/api/fraud-detection/review/{transactionId}")
  void review(
      @PathVariable("transactionId") String transactionId,
      @RequestParam("is_fraud") boolean isFraud,
      @RequestParam("reviewed_by") String reviewedBy);

  record AnalysisRequest(
      @JsonProperty("transaction_id") String transactionId,
      @JsonProperty("user_id") String userId,
      @JsonProperty("transaction_amount") double amount,
      @JsonProperty("transaction_time") String transactionTime,
      @JsonProperty("merchant") String merchant,
      @JsonProperty("merchant_category") String merchantCategory,
      @JsonProperty("transaction_type") String transactionType,
      @JsonProperty("time_since_last_txn") double secondsSinceLastTxn,
      @JsonProperty("user_avg_txn_amount_24h") double avgAmount24h,
      @JsonProperty("user_txn_count_24h") int count24h,
      @JsonProperty("user_avg_txn_amount_7d") double avgAmount7d,
      @JsonProperty("user_txn_count_7d") int count7d,
      @JsonProperty("ip_address") String ipAddress,
      @JsonProperty("device_fingerprint") String deviceFingerprint,
      @JsonProperty("location_country") String locationCountry,
      @JsonProperty("location_city") String locationCity) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  record Analysis(
      @JsonProperty("risk_score") Double riskScore,
      @JsonProperty("risk_level") String riskLevel,
      @JsonProperty("fraud_status") String fraudStatus) {}
}
