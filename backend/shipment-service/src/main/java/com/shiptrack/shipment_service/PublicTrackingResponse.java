package com.shiptrack.shipment_service;

import java.time.LocalDateTime;
import java.util.List;

public record PublicTrackingResponse(
        String trackingNumber,
        ShipmentStatus status,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        List<Event> history) {

    public record Event(ShipmentStatus status, LocalDateTime time) {}
}