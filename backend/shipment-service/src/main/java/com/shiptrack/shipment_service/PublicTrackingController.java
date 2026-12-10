package com.shiptrack.shipment_service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/public/track")
public class PublicTrackingController {

    @Autowired
    private ShipmentService shipmentService;

    @GetMapping("/{trackingNumber}")
    public PublicTrackingResponse track(@PathVariable String trackingNumber) {
        return shipmentService.getPublicTracking(trackingNumber);
    }
}