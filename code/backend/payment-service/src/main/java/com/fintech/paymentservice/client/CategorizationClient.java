package com.fintech.paymentservice.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

/** Client for the Python categorization-service. */
@FeignClient(name = "categorization", url = "${ml.categorization.url:http://localhost:9005}")
public interface CategorizationClient {

  @PostMapping("/categorize_transaction/")
  Category categorize(@RequestBody CategorizationRequest request);

  record CategorizationRequest(
      @JsonProperty("merchant") String merchant, @JsonProperty("description") String description) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  record Category(@JsonProperty("predicted_category") String predictedCategory) {}
}
