package com.fintech.userservice.service;

import com.fintech.userservice.model.User;

public interface UserService {
  User saveUser(User user);

  User findByUsername(String username);

  User findByEmail(String email);

  User findById(Long id);

  /** Disables the account so that it can no longer log in; returns null if the user is unknown. */
  User deactivate(Long id);

  /** Replaces the password with the BCrypt hash of newPassword; returns null if unknown. */
  User changePassword(Long id, String newPassword);
}
