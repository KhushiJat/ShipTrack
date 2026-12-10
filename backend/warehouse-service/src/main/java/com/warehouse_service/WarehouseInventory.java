package com.warehouse_service;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "warehouse_inventory")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class WarehouseInventory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String trackingNumber;

    // Where the parcel physically is: RECEIVED_AT_WAREHOUSE or DISPATCHED.
    private String status;

    // Latest shipment status seen on the Kafka topic (CREATED ... DELIVERED).
    // Used to decide whether the parcel may be dispatched (it must be COLLECTED first).
    private String shipmentStatus;
}
