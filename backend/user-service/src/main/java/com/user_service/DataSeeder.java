package com.user_service;

import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates demo accounts on first start. Staff accounts cannot be self-registered,
 * so they are created here. CHANGE THESE PASSWORDS before any real deployment.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        seed("khushi", "password123", "Khushi (admin)", Role.ADMIN);   // your existing demo login
        seed("warehouse", "warehouse123", "Warehouse Staff", Role.WAREHOUSE);
        seed("courier", "courier123", "Delivery Agent", Role.COURIER);
        seed("priya", "customer123", "Priya (customer)", Role.CUSTOMER);
    }

    private void seed(String username, String password, String fullName, Role role) {
        if (userRepository.existsByUsername(username)) return;
        AppUser u = new AppUser();
        u.setUsername(username);
        u.setPasswordHash(passwordEncoder.encode(password));
        u.setFullName(fullName);
        u.setRole(role);
        userRepository.save(u);
        System.out.println("Seeded demo user '" + username + "' with role " + role);
    }
}
