package com.api_gateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.Date;

@Component
public class JwtUtil {

    private static final long TOKEN_LIFETIME_MS = 1000L * 60 * 60 * 10; // 10 hours

    private final Key key;

    // The secret comes from configuration (jwt.secret <- JWT_SECRET env var), never from source code.
    // It must be at least 32 characters, otherwise the app refuses to start.
    public JwtUtil(@Value("${jwt.secret}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    // The role (CUSTOMER, WAREHOUSE, COURIER, ADMIN) is stored inside the signed token.
    public String generateToken(String username, String role) {
        return Jwts.builder()
                .setSubject(username)
                .claim("role", role)
                .setIssuedAt(new Date(System.currentTimeMillis()))
                .setExpiration(new Date(System.currentTimeMillis() + TOKEN_LIFETIME_MS))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    public void validateToken(final String token) {
        Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token);
    }

    public Claims getClaims(final String token) {
        return Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token).getBody();
    }

    public String getRole(final String token) {
        String role = getClaims(token).get("role", String.class);
        return role == null ? "CUSTOMER" : role; // old tokens without a role get the lowest access
    }
}
