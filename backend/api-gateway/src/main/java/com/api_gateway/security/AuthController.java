
package com.api_gateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;
import reactor.core.publisher.Mono;

import java.util.Map;

@RestController
@RequestMapping("/auth")
public class AuthController {

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    @Qualifier("directWebClientBuilder")
    private WebClient.Builder webClientBuilder;

    @Value("${USER_SERVICE_URL}")
    private String userServiceUrl;

    // Internal secret shared with protected backend services
    @Value("${internal.secret}")
    private String internalSecret;

    // Login
    @PostMapping("/login")
    public Mono<ResponseEntity<Map<String, String>>> login(
            @RequestBody LoginRequest loginRequest,
            ServerHttpResponse response) {

        Map<String, String> credentials = Map.of(
                "username", loginRequest.getUsername() == null
                        ? "" : loginRequest.getUsername(),
                "password", loginRequest.getPassword() == null
                        ? "" : loginRequest.getPassword()
        );

        return webClientBuilder.build()
                .post()
                .uri(userServiceUrl + "/users/verify")
                .header("X-Internal-Secret", internalSecret)
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(credentials)
                .retrieve()
                .bodyToMono(new ParameterizedTypeReference<Map<String, Object>>() {})
                .map(user -> {
                    String username = String.valueOf(user.get("username"));
                    String role = String.valueOf(user.get("role"));

                    response.addCookie(
                            tokenCookie(
                                    jwtUtil.generateToken(username, role),
                                    10 * 60 * 60
                            )
                    );

                    return ResponseEntity.ok(
                            Map.of("username", username, "role", role)
                    );
                })
                .onErrorResume(WebClientResponseException.Unauthorized.class,
                        e -> Mono.just(
                                ResponseEntity.status(401)
                                        .body(Map.of(
                                                "message",
                                                "Invalid username or password"
                                        ))
                        ))
                .doOnError(e -> {
                    System.err.println("LOGIN ERROR: " + e.getMessage());
                    e.printStackTrace();
                })
                .onErrorResume(e -> Mono.just(
                        ResponseEntity.status(503)
                                .body(Map.of(
                                        "message",
                                        "Login service is unavailable. Try again shortly."
                                ))
                ));
    }

    // Registration
    @PostMapping("/register")
    public Mono<ResponseEntity<Object>> register(
            @RequestBody Map<String, String> body) {

        return webClientBuilder.build()
                .post()
                .uri(userServiceUrl + "/users/register")
                .header("X-Internal-Secret", internalSecret)
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(body)
                .exchangeToMono(res -> res
                        .bodyToMono(
                                new ParameterizedTypeReference<Map<String, Object>>() {}
                        )
                        .defaultIfEmpty(Map.of())
                        .map(b -> ResponseEntity
                                .status(res.statusCode())
                                .body((Object) b))
                )
                .doOnError(e -> {
                    System.err.println("REGISTRATION ERROR: " + e.getMessage());
                    e.printStackTrace();
                })
                .onErrorResume(e -> Mono.just(
                        ResponseEntity.status(503)
                                .body((Object) Map.of(
                                        "message",
                                        "Registration is unavailable. Try again shortly."
                                ))
                ));
    }

    // Check logged-in user
    @GetMapping("/me")
    public Mono<ResponseEntity<Map<String, String>>> me(
            @CookieValue(name = "jwt", required = false) String token) {

        if (token == null) {
            return Mono.just(
                    ResponseEntity.status(401)
                            .body(Map.of("message", "Not signed in"))
            );
        }

        try {
            Claims claims = jwtUtil.getClaims(token);

            return Mono.just(
                    ResponseEntity.ok(
                            Map.of(
                                    "username", claims.getSubject(),
                                    "role", jwtUtil.getRole(token)
                            )
                    )
            );

        } catch (JwtException e) {
            return Mono.just(
                    ResponseEntity.status(401)
                            .body(Map.of("message", "Session expired"))
            );
        }
    }

    // Logout
    @PostMapping("/logout")
    public Mono<ResponseEntity<String>> logout(
            ServerHttpResponse response) {

        response.addCookie(tokenCookie("", 0));

        return Mono.just(
                ResponseEntity.ok("Logged out.")
        );
    }

    // JWT cookie
    private ResponseCookie tokenCookie(
            String value,
            long maxAgeSeconds) {

        return ResponseCookie.from("jwt", value)
                .httpOnly(true)
                .secure(true)
                .path("/")
                .sameSite("Lax")
                .maxAge(maxAgeSeconds)
                .build();
    }
}

class LoginRequest {

    private String username;
    private String password;

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }
}
