package com.user_service;

public enum Role {
    CUSTOMER,   // books shipments and sees only their own
    WAREHOUSE,  // receives and dispatches parcels
    COURIER,    // collects and delivers parcels (updates status)
    ADMIN       // sees and does everything
}
