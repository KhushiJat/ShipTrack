package com.shiptrack.shipment_service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

@Service
public class ShipmentEventProducer {

    private static final String TOPIC = "shipment-events";

    @Autowired
    private KafkaTemplate<String, String> kafkaTemplate;

    public void sendShipmentEvent(String trackingNumber, String status) {
        String message = String.format("{\"trackingNumber\": \"%s\", \"status\": \"%s\"}", trackingNumber, status);
        kafkaTemplate.send(TOPIC, trackingNumber, message);
    }
}
