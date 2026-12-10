package com.warehouse_service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

@Service
public class ShipmentEventConsumer {

    @Autowired
    private WarehouseRepository warehouseRepository;

    private final ObjectMapper mapper = new ObjectMapper();

    @KafkaListener(topics = "shipment-events", groupId = "warehouse-group")
    public void consumeShipmentEvent(String message) throws Exception {
        System.out.println("Warehouse Service received event from Kafka: " + message);

        // The message looks like {"trackingNumber": "TRK-1A2B3C4D", "status": "CREATED"}
        JsonNode node = mapper.readTree(message);
        if (!node.hasNonNull("trackingNumber")) {
            return;
        }
        String trackingNumber = node.get("trackingNumber").asText().trim();
        String shipmentStatus = node.path("status").asText(null);

        // Create the row the first time this parcel is seen, then keep its shipment status up to date.
        WarehouseInventory inventory = warehouseRepository.findByTrackingNumber(trackingNumber)
                .orElseGet(() -> {
                    WarehouseInventory created = new WarehouseInventory();
                    created.setTrackingNumber(trackingNumber);
                    created.setStatus("RECEIVED_AT_WAREHOUSE");
                    return created;
                });

        if (shipmentStatus != null && !shipmentStatus.isBlank()) {
            inventory.setShipmentStatus(shipmentStatus);
        }
        warehouseRepository.save(inventory);
    }
}
