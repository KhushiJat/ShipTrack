package com.shiptrack.shipment_service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Objects;

@RestController
@RequestMapping("/api/v1/shipments")
public class ShipmentController {

    // The gateway puts the signed-in user's name and role in these headers (and strips any
    // copy a client tries to send). Services are only reachable through the gateway.
    private static final String USER_HEADER = "X-User-Name";
    private static final String ROLE_HEADER = "X-User-Role";

    @Autowired
    private ShipmentService shipmentService;

    // Who may call this is decided in the gateway: CUSTOMER and ADMIN.
    @PostMapping
    public ResponseEntity<Shipment> createShipment(
            @RequestBody Shipment shipment,
            @RequestHeader(value = USER_HEADER, required = false) String username) {
        Shipment createdShipment = shipmentService.createShipment(shipment, username);
        return new ResponseEntity<>(createdShipment, HttpStatus.CREATED);
    }

    // Staff only (the gateway enforces it): every shipment, newest first, paged.
    @GetMapping
    public PagedResponse<Shipment> listShipments(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return shipmentService.listAll(page, size);
    }

    // Any signed-in user: only the shipments THEY booked.
    @GetMapping("/mine")
    public PagedResponse<Shipment> myShipments(
            @RequestHeader(value = USER_HEADER, required = false) String username,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return shipmentService.listMine(username, page, size);
    }

    // Staff (ADMIN, WAREHOUSE, COURIER) can view any shipment. A CUSTOMER can only view their own.
    @GetMapping("/{trackingNumber}")
    public ResponseEntity<Shipment> getShipment(
            @PathVariable String trackingNumber,
            @RequestHeader(value = USER_HEADER, required = false) String username,
            @RequestHeader(value = ROLE_HEADER, required = false) String role) {
        Shipment shipment = shipmentService.getShipmentByTrackingNumber(trackingNumber);

        if ("CUSTOMER".equalsIgnoreCase(role) && !Objects.equals(username, shipment.getCreatedBy())) {
            // 404 rather than 403, so a customer cannot tell whether someone else's number exists
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Shipment not found with tracking number: " + trackingNumber);
        }
        return ResponseEntity.ok(shipment);
    }

    // Who may call this is decided in the gateway: COURIER and ADMIN.
    @PutMapping("/{trackingNumber}/status")
    public ResponseEntity<Shipment> updateShipmentStatus(
            @PathVariable String trackingNumber,
            @RequestParam ShipmentStatus status) {

        // IN_TRANSIT is only set automatically when the warehouse dispatches the parcel.
        // Without this check a courier could skip the warehouse step.
        if (status == ShipmentStatus.IN_TRANSIT) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "IN_TRANSIT is set automatically when the warehouse dispatches the parcel");
        }

        Shipment updatedShipment = shipmentService.updateShipmentStatus(trackingNumber, status);
        return ResponseEntity.ok(updatedShipment);
    }
}