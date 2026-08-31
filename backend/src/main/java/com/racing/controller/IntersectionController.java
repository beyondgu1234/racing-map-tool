package com.racing.controller;

import com.racing.dto.IntersectionRequest;
import com.racing.dto.IntersectionResponse;
import com.racing.service.IntersectionService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/query")
public class IntersectionController {

    private final IntersectionService intersectionService;

    public IntersectionController(IntersectionService intersectionService) {
        this.intersectionService = intersectionService;
    }

    @PostMapping("/intersection")
    public IntersectionResponse calculateIntersection(@Valid @RequestBody IntersectionRequest request) {
        return intersectionService.calculate(request);
    }
}