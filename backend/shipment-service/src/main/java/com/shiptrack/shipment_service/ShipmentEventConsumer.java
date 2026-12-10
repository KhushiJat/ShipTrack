package com.shiptrack.shipment_service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

@Service
public class ShipmentEventConsumer {

    @Autowired
    private ShipmentRepository shipmentRepository;

    @Autowired
    private ShipmentService shipmentService;

    private final ObjectMapper mapper = new ObjectMapper();

    @KafkaListener(topics = "shipment-events", groupId = "shipment-group")
    public void consumeShipmentEvent(String message) {
        System.out.println("Received Shipment Event -> " + message);
    }

    // When the warehouse dispatches a parcel, the shipment becomes IN_TRANSIT.
    @KafkaListener(topics = "warehouse-events", groupId = "shipment-group")
    public void consumeWarehouseEvent(String message) throws Exception {
        JsonNode n = mapper.readTree(message);
        if (!"DISPATCHED".equals(n.path("status").asText())) return;

        String trackingNumber = n.get("trackingNumber").asText();
        Shipment shipment = shipmentRepository.findByTrackingNumber(trackingNumber).orElse(null);

        // Only a COLLECTED parcel can leave the warehouse.
        if (shipment == null || shipment.getStatus() != ShipmentStatus.COLLECTED) {
            System.out.println("Ignoring dispatch for " + trackingNumber + " (status: "
                    + (shipment == null ? "unknown" : shipment.getStatus()) + ")");
            return;
        }
        shipmentService.updateShipmentStatus(trackingNumber, ShipmentStatus.IN_TRANSIT);
    }
}