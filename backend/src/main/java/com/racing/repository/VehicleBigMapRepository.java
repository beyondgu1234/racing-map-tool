package com.racing.repository;

import com.racing.entity.VehicleBigMap;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;

public interface VehicleBigMapRepository extends JpaRepository<VehicleBigMap, Long> {
    List<VehicleBigMap> findBySeasonIdAndVehicleIdIn(Long seasonId, Collection<Long> vehicleIds);

    List<VehicleBigMap> findBySeasonId(Long seasonId);

    List<VehicleBigMap> findBySeasonIdAndVehicleId(Long seasonId, Long vehicleId);

    void deleteBySeasonId(Long seasonId);

    void deleteBySeasonIdAndVehicleId(Long seasonId, Long vehicleId);

    void deleteByVehicleId(Long vehicleId);

    void deleteByMapId(Long mapId);
}