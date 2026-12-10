package com.warehouse_service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/warehouse")
public class WarehouseController {

    @Autowired
    private WarehouseService warehouseService;

    @GetMapping("/inventory")
    public List<WarehouseInventory> getAllInventory() {
        return warehouseService.getAllInventory();
    }

    @PostMapping("/dispatch/{trackingNumber}")
    public WarehouseInventory dispatchShipment(@PathVariable String trackingNumber) {
        return warehouseService.dispatchShipment(trackingNumber);
    }
}