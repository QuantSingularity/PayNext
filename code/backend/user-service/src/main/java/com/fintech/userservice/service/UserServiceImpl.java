package com.fintech.userservice.service;

import com.fintech.userservice.model.User;
import com.fintech.userservice.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserServiceImpl implements UserService {

  private final UserRepository userRepository;
  private final PasswordEncoder passwordEncoder;

  @Autowired
  public UserServiceImpl(UserRepository userRepository, PasswordEncoder passwordEncoder) {
    this.userRepository = userRepository;
    this.passwordEncoder = passwordEncoder;
  }

  @Override
  public User saveUser(User user) {
    if (user.getPassword() == null || user.getPassword().isBlank()) {
      throw new IllegalArgumentException("Password must not be empty");
    }
    if (userRepository.existsByEmail(user.getEmail())) {
      throw new IllegalArgumentException("Email address is already in use");
    }
    user.setPassword(passwordEncoder.encode(user.getPassword()));
    if (user.getRole() == null || user.getRole().isBlank()) {
      user.setRole("ROLE_USER");
    }
    return userRepository.save(user);
  }

  @Override
  public User findByUsername(String username) {
    return userRepository.findByUsername(username);
  }

  @Override
  public User findByEmail(String email) {
    return userRepository.findByEmail(email).orElse(null);
  }

  @Override
  public User findById(Long id) {
    return userRepository.findById(id).orElse(null);
  }

  @Override
  public User deactivate(Long id) {
    User user = userRepository.findById(id).orElse(null);
    if (user == null) {
      return null;
    }
    user.setEnabled(false);
    return userRepository.save(user);
  }

  @Override
  public User changePassword(Long id, String newPassword) {
    User user = userRepository.findById(id).orElse(null);
    if (user == null) {
      return null;
    }
    user.setPassword(passwordEncoder.encode(newPassword));
    return userRepository.save(user);
  }
}
