package com.user_service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Called by the API gateway only (it is NOT exposed as a public route).
 */
@RestController
@RequestMapping("/users")
public class UserController {

    public record RegisterRequest(String username, String password, String fullName) {}
    public record CredentialsRequest(String username, String password) {}
    public record UserView(String username, String fullName, Role role) {}

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    // Anyone can register, but only ever as a CUSTOMER. The role is never taken from the request.
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest req) {
        String username = clean(req.username());
        if (!username.matches("[a-z0-9._-]{3,30}")) {
            return ResponseEntity.badRequest().body(Map.of("message",
                    "Username must be 3-30 characters: letters, numbers, dot, dash or underscore."));
        }
        if (req.password() == null || req.password().length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("message",
                    "Password must be at least 6 characters."));
        }
        if (userRepository.existsByUsername(username)) {
            return ResponseEntity.status(409).body(Map.of("message", "That username is already taken."));
        }

        AppUser user = new AppUser();
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setFullName(req.fullName() == null ? null : req.fullName().trim());
        user.setRole(Role.CUSTOMER);
        userRepository.save(user);

        return ResponseEntity.status(201).body(new UserView(user.getUsername(), user.getFullName(), user.getRole()));
    }

    // Checks a username and password. The gateway uses this to log people in.
    @PostMapping("/verify")
    public ResponseEntity<?> verify(@RequestBody CredentialsRequest req) {
        String username = clean(req.username());
        AppUser user = userRepository.findByUsername(username).orElse(null);

        if (user == null || req.password() == null
                || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            return ResponseEntity.status(401).body(Map.of("message", "Invalid username or password"));
        }
        return ResponseEntity.ok(new UserView(user.getUsername(), user.getFullName(), user.getRole()));
    }

    private static String clean(String s) {
        return s == null ? "" : s.trim().toLowerCase();
    }
}
