package com.fintech.paymentservice.client;

import com.fintech.paymentservice.dto.UserDTO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;

@FeignClient(name = "user-service", fallback = UserClient.UserClientFallback.class)
public interface UserClient {

  @GetMapping("/users/{id}")
  UserDTO getUserById(
      @PathVariable("id") Long id, @RequestHeader("Authorization") String authorization);

  @Component
  class UserClientFallback implements UserClient {
    private static final Logger logger = LoggerFactory.getLogger(UserClientFallback.class);

    @Override
    public UserDTO getUserById(Long id, String authorization) {
      logger.warn("User service is down. Using fallback for user ID: {}", id);
      return new UserDTO(id, "Unknown User", null);
    }
  }
}
