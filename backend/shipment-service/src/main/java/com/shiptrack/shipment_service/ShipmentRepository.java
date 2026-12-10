package com.shiptrack.shipment_service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ShipmentRepository extends JpaRepository<Shipment, Long> {
    Optional<Shipment> findByTrackingNumber(String trackingNumber);

    // A customer's own shipments (createdBy = their username), one page at a time.
    Page<Shipment> findByCreatedBy(String createdBy, Pageable pageable);
}
