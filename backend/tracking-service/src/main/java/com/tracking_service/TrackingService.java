package com.tracking_service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class TrackingService {

    @Autowired
    private TrackingRepository trackingRepository;

    // Cached in Redis. ShipmentEventConsumer evicts this cache whenever a Kafka event changes a status.
    @Cacheable(value = "trackings")
    public List<ShipmentTracking> getAllTrackings() {
        return trackingRepository.findAll();
    }
}