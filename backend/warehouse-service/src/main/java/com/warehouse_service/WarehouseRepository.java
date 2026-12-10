package com.warehouse_service;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface WarehouseRepository extends JpaRepository<WarehouseInventory, Long> {
    Optional<WarehouseInventory> findByTrackingNumber(String trackingNumber);
}
