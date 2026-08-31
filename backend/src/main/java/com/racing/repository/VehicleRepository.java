package com.racing.repository;

import com.racing.entity.Vehicle;
import com.racing.entity.Vehicle.GroupType;
import com.racing.entity.Vehicle.VehicleStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface VehicleRepository extends JpaRepository<Vehicle, Long> {
    List<Vehicle> findByGroupTypeAndStatus(GroupType groupType, VehicleStatus status);
    List<Vehicle> findByStatus(VehicleStatus status);
}