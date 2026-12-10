package com.notification_service;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

@Service
public class ShipmentEventConsumer {

    @KafkaListener(topics = "shipment-events", groupId = "notification-group")
    public void consumeShipmentEvent(String message) {
        System.out.println("==========================================");
        System.out.println("[NOTIFICATION SERVICE] Alert Triggered!");
        System.out.println("Received Shipment Event: " + message);
        System.out.println("Sending SMS / Email notification to customer...");
        System.out.println("==========================================");
    }

    @KafkaListener(topics = "warehouse-events", groupId = "notification-group")
    public void consumeWarehouseEvent(String message) {
        System.out.println("==========================================");
        System.out.println("[NOTIFICATION SERVICE] Dispatch Alert!");
        System.out.println("Received Warehouse Event: " + message);
        System.out.println("Sending dispatch update to customer...");
        System.out.println("==========================================");
    }
}