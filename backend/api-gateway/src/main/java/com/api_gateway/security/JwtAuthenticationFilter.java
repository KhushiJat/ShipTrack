package com.api_gateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpCookie;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Role-based access control for the whole system.
 *
 *  Role        What they do
 *  ----------  ---------------------------------------------------------------------------
 *  CUSTOMER    Books shipments, views ONLY their own shipment, uses the public tracking page
 *  WAREHOUSE   Views parcels, dispatches collected parcels out of the warehouse
 *  COURIER     Views parcels, collects and delivers them (updates the shipment status)
 *  ADMIN       Everything
 */
@Component
public class JwtAuthenticationFilter implements GlobalFilter, Ordered {

    private static final Set<String> ADMIN_ONLY = Set.of("ADMIN");
    private static final Set<String> STAFF = Set.of("ADMIN", "WAREHOUSE", "COURIER");

    private record Rule(String method, Pattern path, Set<String> roles) {
        boolean matches(String m, String p) {
            return ("ANY".equals(method) || method.equals(m)) && path.matcher(p).matches();
        }
    }

    // The service prefix is optional so the rules work whether or not the gateway has stripped it.
    // Anything not listed here is open to every signed-in user (e.g. GET one shipment, where the
    // shipment service checks ownership for customers).
    private static final List<Rule> RULES = List.of(
            // book a shipment
            new Rule("POST", p("^(/shipment-service)?/api/v1/shipments/?$"), Set.of("ADMIN", "CUSTOMER")),
            // list ALL shipments (customers use /shipments/mine instead)
            new Rule("GET", p("^(/shipment-service)?/api/v1/shipments/?$"), STAFF),
            // move a parcel along: pickup scheduled, collected, out for delivery, delivered
            new Rule("PUT", p("^(/shipment-service)?/api/v1/shipments/[^/]+/status/?$"), Set.of("ADMIN", "COURIER")),
            // send a collected parcel out of the warehouse
            new Rule("POST", p("^(/warehouse-service)?/warehouse/dispatch/[^/]+/?$"), Set.of("ADMIN", "WAREHOUSE")),
            // lists of ALL parcels are for staff only
            new Rule("GET", p("^(/warehouse-service)?/warehouse/inventory/?$"), STAFF),
            new Rule("GET", p("^(/tracking-service)?/tracking(/.*)?$"), STAFF),
            // direct access to the user service (password checks, registration): admin only
            new Rule("ANY", p("^/user-service(/.*)?$"), ADMIN_ONLY)
    );

    private static Pattern p(String regex) {
        return Pattern.compile(regex);
    }

    @Autowired
    private JwtUtil jwtUtil;

    // Proves to the downstream services that the request really came through this gateway.
    @Value("${internal.secret}")
    private String internalSecret;

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();

        // Open endpoints: login/register/logout and the read-only public tracking page.
        // Identity headers from outside are always removed, so nobody can pretend to be someone else.
        if (path.startsWith("/auth")
                || path.startsWith("/api/v1/public/")
                || path.startsWith("/shipment-service/api/v1/public/")) {
            return chain.filter(withIdentity(exchange, null, null));
        }

        HttpCookie jwtCookie = request.getCookies().getFirst("jwt");
        if (jwtCookie == null) {
            return onError(exchange, HttpStatus.UNAUTHORIZED);
        }

        String username;
        String role;
        try {
            Claims claims = jwtUtil.getClaims(jwtCookie.getValue()); // checks signature and expiry
            username = claims.getSubject();
            String claimRole = claims.get("role", String.class);
            role = claimRole == null ? "CUSTOMER" : claimRole.toUpperCase(); // lowest access if missing
        } catch (ExpiredJwtException e) {
            return onError(exchange, HttpStatus.UNAUTHORIZED);
        } catch (JwtException | IllegalArgumentException e) {
            return onError(exchange, HttpStatus.UNAUTHORIZED);
        }

        String method = request.getMethod().name();
        for (Rule rule : RULES) {
            if (rule.matches(method, path) && !rule.roles().contains(role)) {
                return onError(exchange, HttpStatus.FORBIDDEN);
            }
        }

        return chain.filter(withIdentity(exchange, username, role));
    }

    // Run early, before the gateway rewrites the path and forwards the request.
    @Override
    public int getOrder() {
        return -1;
    }

    // Replaces X-User-Name / X-User-Role with trusted values (or removes them when nobody is signed in).
    private ServerWebExchange withIdentity(ServerWebExchange exchange, String username, String role) {
        ServerHttpRequest mutated = exchange.getRequest().mutate()
                .headers(h -> {
                    h.remove("X-User-Name");
                    h.remove("X-User-Role");
                    h.set("X-Internal-Secret", internalSecret); // replaces anything a client sent
                    if (username != null) h.add("X-User-Name", username);
                    if (role != null) h.add("X-User-Role", role);
                })
                .build();
        return exchange.mutate().request(mutated).build();
    }

    private Mono<Void> onError(ServerWebExchange exchange, HttpStatus httpStatus) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(httpStatus);
        return response.setComplete();
    }
}