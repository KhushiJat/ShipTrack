package com.warehouse_service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class WarehouseService {

    @Autowired
    private WarehouseRepository warehouseRepository;

    @Autowired
    private KafkaTemplate<String, String> kafkaTemplate;

    public List<WarehouseInventory> getAllInventory() {
        return warehouseRepository.findAll();
    }

    public WarehouseInventory dispatchShipment(String trackingNumber) {
        WarehouseInventory item = warehouseRepository.findByTrackingNumber(trackingNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Parcel not found in warehouse: " + trackingNumber));

        if ("DISPATCHED".equals(item.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Parcel " + trackingNumber + " is already dispatched");
        }

        // Only a COLLECTED parcel can leave the warehouse (same rule the shipment service enforces).
        if (!"COLLECTED".equals(item.getShipmentStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Parcel must be COLLECTED before dispatch (current shipment status: "
                            + (item.getShipmentStatus() == null ? "unknown" : item.getShipmentStatus()) + ")");
        }

        item.setStatus("DISPATCHED");
        WarehouseInventory saved = warehouseRepository.save(item);

        String eventPayload = "{\"trackingNumber\": \"" + trackingNumber
                + "\", \"event\": \"ShipmentDispatched\", \"status\": \"DISPATCHED\"}";
        // Keyed by tracking number so all events for one parcel stay in order.
        kafkaTemplate.send("warehouse-events", trackingNumber, eventPayload);
        return saved;
    }
}