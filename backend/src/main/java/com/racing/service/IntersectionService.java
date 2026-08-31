package com.racing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.racing.dto.IntersectionRequest;
import com.racing.dto.IntersectionResponse;
import com.racing.dto.MapIntersectionItem;
import com.racing.entity.MapInfo;
import com.racing.entity.Vehicle;
import com.racing.entity.VehicleBigMap;
import com.racing.mapper.MapInfoMapper;
import com.racing.mapper.VehicleBigMapMapper;
import com.racing.mapper.VehicleMapper;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class IntersectionService {

    private final VehicleBigMapMapper bindingMapper;
    private final MapInfoMapper mapInfoMapper;
    private final VehicleMapper vehicleMapper;

    public IntersectionService(VehicleBigMapMapper bindingMapper,
                               MapInfoMapper mapInfoMapper,
                               VehicleMapper vehicleMapper) {
        this.bindingMapper = bindingMapper;
        this.mapInfoMapper = mapInfoMapper;
        this.vehicleMapper = vehicleMapper;
    }

    public IntersectionResponse calculate(IntersectionRequest request) {
        Long seasonId = request.getSeasonId();
        List<Long> vehicleIds = request.getVehicleIds();

        List<VehicleBigMap> bindings = bindingMapper.selectList(
                new LambdaQueryWrapper<VehicleBigMap>()
                        .eq(VehicleBigMap::getSeasonId, seasonId)
                        .in(VehicleBigMap::getVehicleId, vehicleIds));

        Map<Long, Vehicle> vehicleMap = vehicleMapper.selectBatchIds(vehicleIds)
                .stream().collect(Collectors.toMap(Vehicle::getId, v -> v));

        // Group mapIds by vehicleId
        Map<Long, Set<Long>> vehicleMapSets = new LinkedHashMap<>();
        for (Long vid : vehicleIds) {
            vehicleMapSets.put(vid, new HashSet<>());
        }
        for (VehicleBigMap b : bindings) {
            vehicleMapSets.computeIfAbsent(b.getVehicleId(), k -> new HashSet<>()).add(b.getMapId());
        }

        // Detect vehicles with no big maps
        List<String> emptyVehicles = new ArrayList<>();
        for (Long vid : vehicleIds) {
            Set<Long> mapSet = vehicleMapSets.get(vid);
            if (mapSet == null || mapSet.isEmpty()) {
                emptyVehicles.add(vehicleMap.containsKey(vid) ? vehicleMap.get(vid).getName() : "Vehicle#" + vid);
            }
        }

        // Compute union
        Set<Long> union = new LinkedHashSet<>();
        for (Set<Long> mapSet : vehicleMapSets.values()) {
            if (mapSet != null) {
                union.addAll(mapSet);
            }
        }

        // Compute intersection
        Set<Long> intersection = null;
        boolean hasEmptyVehicle = !emptyVehicles.isEmpty();

        if (hasEmptyVehicle) {
            intersection = Collections.emptySet();
        } else {
            for (Long vid : vehicleIds) {
                Set<Long> mapSet = vehicleMapSets.get(vid);
                if (mapSet == null) {
                    intersection = Collections.emptySet();
                    break;
                }
                if (intersection == null) {
                    intersection = new HashSet<>(mapSet);
                } else {
                    intersection.retainAll(mapSet);
                }
            }
            if (intersection == null) intersection = Collections.emptySet();
        }

        // Load map names
        Map<Long, String> mapNames = new HashMap<>();
        if (!union.isEmpty()) {
            List<MapInfo> maps = mapInfoMapper.selectBatchIds(new ArrayList<>(union));
            for (MapInfo m : maps) {
                mapNames.put(m.getId(), m.getName());
            }
        }

        final Set<Long> finalIntersection = intersection;

        // Build response items
        List<MapIntersectionItem> items = new ArrayList<>();
        List<Long> sortedMaps = new ArrayList<>(union);
        sortedMaps.sort((a, b) -> {
            boolean aInter = finalIntersection.contains(a);
            boolean bInter = finalIntersection.contains(b);
            if (aInter && !bInter) return -1;
            if (!aInter && bInter) return 1;
            return Long.compare(a, b);
        });
        for (Long mapId : sortedMaps) {
            List<Long> owningVehicles = new ArrayList<>();
            for (Map.Entry<Long, Set<Long>> entry : vehicleMapSets.entrySet()) {
                if (entry.getValue() != null && entry.getValue().contains(mapId)) {
                    owningVehicles.add(entry.getKey());
                }
            }
            boolean isInter = finalIntersection.contains(mapId);
            items.add(new MapIntersectionItem(
                    mapId,
                    mapNames.getOrDefault(mapId, "Unknown"),
                    owningVehicles,
                    isInter,
                    owningVehicles.size()
            ));
        }

        IntersectionResponse response = new IntersectionResponse();
        response.setMaps(items);
        response.setUnionCount(union.size());
        response.setIntersectionCount(finalIntersection.size());
        response.setHasEmptyVehicle(hasEmptyVehicle);
        if (hasEmptyVehicle) {
            response.setWarningMessage("车辆 " + String.join(", ", emptyVehicles) + " 无大分图数据，未计入交集");
        }
        return response;
    }
}
