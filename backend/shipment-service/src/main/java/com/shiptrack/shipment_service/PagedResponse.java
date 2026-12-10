package com.shiptrack.shipment_service;

import org.springframework.data.domain.Page;

import java.util.List;

// One page of results. A plain record keeps the JSON shape stable for the frontend.
public record PagedResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {

    public static <T> PagedResponse<T> of(Page<T> p) {
        return new PagedResponse<>(p.getContent(), p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages());
    }
}
