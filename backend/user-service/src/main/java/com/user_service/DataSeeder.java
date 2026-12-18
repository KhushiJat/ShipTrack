package com.user_service;

import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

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
        seed("khushi",    System.getenv("ADMIN_PASSWORD"),     "Khushi (admin)",   Role.ADMIN);
        seed("warehouse", System.getenv("WAREHOUSE_PASSWORD"), "Warehouse Staff",  Role.WAREHOUSE);
        seed("courier",   System.getenv("COURIER_PASSWORD"),   "Delivery Agent",   Role.COURIER);
        seed("priya",     System.getenv("CUSTOMER_PASSWORD"),  "Priya (customer)", Role.CUSTOMER);
    }

    private void seed(String username, String password, String fullName, Role role) {
        if (password == null || password.length() < 8) {
            System.out.println("Skipping seed user '" + username + "': password variable not set (min 8 characters)");
            return;
        }
        if (userRepository.existsByUsername(username)) return;

        AppUser u = new AppUser();
        u.setUsername(username);
        u.setPasswordHash(passwordEncoder.encode(password));
        u.setFullName(fullName);
        u.setRole(role);
        userRepository.save(u);
        System.out.println("Seeded user '" + username + "' with role " + role);
    }
}