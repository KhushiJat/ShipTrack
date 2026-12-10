package com.shiptrack.shipment_service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CachePut;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class ShipmentService {

    @Autowired
    private ShipmentRepository shipmentRepository;

    @Autowired
    private ShipmentHistoryRepository historyRepository;

    @Autowired
    private ShipmentEventProducer eventProducer;

    @Transactional
    public Shipment createShipment(Shipment shipment, String createdBy) {
        // Never trust client-supplied fields: a body containing "id" would otherwise overwrite an existing row.
        shipment.setId(null);
        shipment.setCreatedBy(createdBy);
        shipment.setSenderName(requireText(shipment.getSenderName(), "senderName"));
        shipment.setRecipientName(requireText(shipment.getRecipientName(), "recipientName"));
        shipment.setDeliveryAddress(requireText(shipment.getDeliveryAddress(), "deliveryAddress"));

        String trackingNumber = "TRK-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        shipment.setTrackingNumber(trackingNumber);
        shipment.setStatus(ShipmentStatus.CREATED);

        Shipment savedShipment = shipmentRepository.save(shipment);
        historyRepository.save(new ShipmentHistory(trackingNumber, ShipmentStatus.CREATED));

        eventProducer.sendShipmentEvent(
                savedShipment.getTrackingNumber(),
                savedShipment.getStatus().name()
        );

        return savedShipment;
    }

    @Cacheable(value = "shipment")
    public Shipment getShipmentByTrackingNumber(String trackingNumber) {
        return shipmentRepository.findByTrackingNumber(trackingNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Shipment not found with tracking number: " + trackingNumber));
    }

    @CachePut(value = "shipment", key = "#trackingNumber")
    @Transactional
    public Shipment updateShipmentStatus(String trackingNumber, ShipmentStatus newStatus) {
        Shipment shipment = getShipmentByTrackingNumber(trackingNumber);

        // Real-world rule: a parcel only moves to the very next step.
        if (newStatus.ordinal() != shipment.getStatus().ordinal() + 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cannot move from " + shipment.getStatus() + " to " + newStatus);
        }

        shipment.setStatus(newStatus);
        Shipment updatedShipment = shipmentRepository.save(shipment);
        historyRepository.save(new ShipmentHistory(trackingNumber, newStatus));

        eventProducer.sendShipmentEvent(
                updatedShipment.getTrackingNumber(),
                updatedShipment.getStatus().name()
        );

        return updatedShipment;
    }

    // Public, read-only view. Reads the database directly (no cache) and exposes no personal details.
    public PublicTrackingResponse getPublicTracking(String trackingNumber) {
        String tn = trackingNumber.trim().toUpperCase();
        Shipment s = shipmentRepository.findByTrackingNumber(tn)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Shipment not found"));

        List<PublicTrackingResponse.Event> events = historyRepository
                .findByTrackingNumberOrderByEventTimeAscIdAsc(tn).stream()
                .map(h -> new PublicTrackingResponse.Event(h.getStatus(), h.getEventTime()))
                .toList();

        // Shipments created before this feature have no history yet.
        if (events.isEmpty()) {
            events = List.of(new PublicTrackingResponse.Event(s.getStatus(), s.getUpdatedAt()));
        }

        return new PublicTrackingResponse(s.getTrackingNumber(), s.getStatus(),
                s.getCreatedAt(), s.getUpdatedAt(), events);
    }

    // Staff: every shipment, newest first, one page at a time.
    public PagedResponse<Shipment> listAll(int page, int size) {
        return PagedResponse.of(shipmentRepository.findAll(pageRequest(page, size)));
    }

    // Customer: only the shipments they booked.
    public PagedResponse<Shipment> listMine(String username, int page, int size) {
        if (username == null || username.isBlank()) {
            return new PagedResponse<>(List.of(), 0, size, 0, 0);
        }
        return PagedResponse.of(shipmentRepository.findByCreatedBy(username, pageRequest(page, size)));
    }

    private static Pageable pageRequest(int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100); // never return more than 100 rows at once
        return PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
    }

    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required");
        }
        return value.trim();
    }
}