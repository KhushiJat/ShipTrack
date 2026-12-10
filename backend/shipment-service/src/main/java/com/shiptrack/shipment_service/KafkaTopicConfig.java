package com.shiptrack.shipment_service;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
public class KafkaTopicConfig {

    @Bean
    public NewTopic shipmentEventsTopic() {
        return TopicBuilder.name("shipment-events")
                .partitions(3)
                .replicas(1)
                .build();
    }
}
