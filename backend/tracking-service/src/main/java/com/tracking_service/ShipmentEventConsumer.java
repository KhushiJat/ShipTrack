package com.tracking_service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

/**
 * The tracking status follows the SHIPMENT status only (CREATED ... DELIVERED).
 * Where the parcel physically is (received / dispatched) is the warehouse service's job,
 * so this service no longer listens to warehouse events. That also removes a race between
 * the two topics, which have no ordering guarantee between them.
 */
@Service
public class ShipmentEventConsumer {

    @Autowired
    private TrackingRepository trackingRepository;

    private final ObjectMapper mapper = new ObjectMapper();

    @CacheEvict(value = "trackings", allEntries = true)
    @KafkaListener(topics = "shipment-events", groupId = "tracking-group")
    public void consumeShipmentEvent(String message) throws Exception {
        JsonNode n = mapper.readTree(message);
        if (!n.hasNonNull("trackingNumber") || !n.hasNonNull("status")) {
            return;
        }
        String tn = n.get("trackingNumber").asText().trim();
        String status = n.get("status").asText().trim();
        if (tn.isEmpty() || status.isEmpty()) {
            return;
        }

        ShipmentTracking t = trackingRepository.findByTrackingNumber(tn)
                .orElseGet(ShipmentTracking::new);
        t.setTrackingNumber(tn);
        t.setStatus(status);
        trackingRepository.save(t);
    }
}