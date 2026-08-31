package com.racingmap.controller;

import com.racingmap.entity.Car;
import com.racingmap.service.CarService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/cars")
public class CarController {

    @Autowired
    private CarService carService;

    @GetMapping
    public ResponseEntity<List<Car>> findAll(
            @RequestParam(required = false, defaultValue = "false") boolean onlyWithHighScore) {
        return ResponseEntity.ok(onlyWithHighScore ? carService.findAllForQuery() : carService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Car> findById(@PathVariable Integer id) {
        Car car = carService.findById(id);
        return car != null ? ResponseEntity.ok(car) : ResponseEntity.notFound().build();
    }

    @GetMapping("/group/{groupId}")
    public ResponseEntity<List<Car>> findByGroupId(@PathVariable Integer groupId) {
        return ResponseEntity.ok(carService.findByGroupId(groupId));
    }

    @GetMapping("/search")
    public ResponseEntity<List<Car>> searchByName(@RequestParam String keyword) {
        return ResponseEntity.ok(carService.searchByName(keyword));
    }

    @PostMapping
    public ResponseEntity<Void> insert(@RequestBody Car car) {
        carService.insert(car);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<Void> update(@PathVariable Integer id, @RequestBody Car car) {
        car.setId(id);
        carService.update(car);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteById(@PathVariable Integer id) {
        carService.deleteById(id);
        return ResponseEntity.ok().build();
    }
}
