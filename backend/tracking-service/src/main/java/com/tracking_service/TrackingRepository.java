package com.tracking_service;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TrackingRepository extends JpaRepository<ShipmentTracking, Long> {
    Optional<ShipmentTracking> findByTrackingNumber(String trackingNumber);
}