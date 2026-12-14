
package com.api_gateway.security;

import org.springframework.cloud.client.loadbalancer.LoadBalanced;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.reactive.function.client.WebClient;

@Configuration
public class WebClientConfig {

    // Used for internal microservice calls through Eureka.
    @Bean
    @LoadBalanced
    public WebClient.Builder loadBalancedWebClientBuilder() {
        return WebClient.builder();
    }

    // Used for direct calls to public Render service URLs.
    @Bean
    public WebClient.Builder directWebClientBuilder() {
        return WebClient.builder();
    }
}
