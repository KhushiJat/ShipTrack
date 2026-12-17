package com.shiptrack.shipment_service;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class InternalSecretFilter extends OncePerRequestFilter {

    private static final String SECRET_HEADER = "X-Internal-Secret";

    @Value("${internal.secret:}")
    private String internalSecret;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {

        String path = request.getRequestURI();

        // Keep public shipment tracking accessible.
        if (path.startsWith("/api/v1/public/track/")) {
            return true;
        }

        // Allow health checks and application information.
        return path.equals("/actuator/health")
                || path.startsWith("/actuator/health/")
                || path.equals("/actuator/info");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String suppliedSecret = request.getHeader(SECRET_HEADER);

        // Reject requests if the internal secret is missing or blank.
        if (internalSecret == null
                || internalSecret.isBlank()
                || suppliedSecret == null
                || suppliedSecret.isBlank()
                || !MessageDigest.isEqual(
                        suppliedSecret.getBytes(StandardCharsets.UTF_8),
                        internalSecret.getBytes(StandardCharsets.UTF_8))) {

            response.sendError(
                    HttpServletResponse.SC_FORBIDDEN,
                    "Requests must come through the API Gateway"
            );
            return;
        }

        filterChain.doFilter(request, response);
    }
}