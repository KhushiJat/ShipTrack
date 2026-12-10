package com.shiptrack.shipment_service;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(name = "shipment_history", indexes = @Index(columnList = "trackingNumber"))
@Data
@NoArgsConstructor
public class ShipmentHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String trackingNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ShipmentStatus status;

    @Column(nullable = false)
    private LocalDateTime eventTime;

    public ShipmentHistory(String trackingNumber, ShipmentStatus status) {
        this.trackingNumber = trackingNumber;
        this.status = status;
        this.eventTime = LocalDateTime.now();
    }
}