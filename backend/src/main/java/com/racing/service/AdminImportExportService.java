package com.racing.service;

import com.racing.entity.MapInfo;
import com.racing.entity.Season;
import com.racing.entity.Vehicle;
import com.racing.entity.VehicleBigMap;
import com.racing.mapper.*;
import com.racing.util.ExcelUtil;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AdminImportExportService {

    private final ExcelUtil excelUtil;
    private final SeasonMapper seasonMapper;
    private final VehicleMapper vehicleMapper;
    private final MapInfoMapper mapInfoMapper;
    private final VehicleBigMapMapper bindingMapper;

    public AdminImportExportService(ExcelUtil excelUtil, SeasonMapper seasonMapper,
                                     VehicleMapper vehicleMapper, MapInfoMapper mapInfoMapper,
                                     VehicleBigMapMapper bindingMapper) {
        this.excelUtil = excelUtil;
        this.seasonMapper = seasonMapper;
        this.vehicleMapper = vehicleMapper;
        this.mapInfoMapper = mapInfoMapper;
        this.bindingMapper = bindingMapper;
    }

    @Transactional
    public String importData(String type, MultipartFile file) throws Exception {
        return switch (type) {
            case "seasons" -> {
                List<Season> list = excelUtil.importSeasons(file.getInputStream());
                for (Season s : list) seasonMapper.insert(s);
                yield "Imported " + list.size() + " seasons";
            }
            case "vehicles" -> {
                List<Vehicle> list = excelUtil.importVehicles(file.getInputStream());
                for (Vehicle v : list) vehicleMapper.insert(v);
                yield "Imported " + list.size() + " vehicles";
            }
            case "maps" -> {
                List<MapInfo> list = excelUtil.importMaps(file.getInputStream());
                for (MapInfo m : list) mapInfoMapper.insert(m);
                yield "Imported " + list.size() + " maps";
            }
            case "bindings" -> {
                List<VehicleBigMap> list = excelUtil.importBindings(file.getInputStream());
                for (VehicleBigMap b : list) bindingMapper.insert(b);
                yield "Imported " + list.size() + " bindings";
            }
            default -> throw new IllegalArgumentException("Unknown import type: " + type);
        };
    }

    public void exportData(String type, HttpServletResponse response) throws Exception {
        String filename = switch (type) {
            case "seasons" -> "seasons.xlsx";
            case "vehicles" -> "vehicles.xlsx";
            case "maps" -> "maps.xlsx";
            case "bindings" -> "bindings.xlsx";
            default -> throw new IllegalArgumentException("Unknown export type: " + type);
        };

        response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        response.setHeader("Content-Disposition",
                "attachment; filename=" + URLEncoder.encode(filename, StandardCharsets.UTF_8));

        switch (type) {
            case "seasons" -> excelUtil.exportSeasons(seasonMapper.selectList(null), response.getOutputStream());
            case "vehicles" -> excelUtil.exportVehicles(vehicleMapper.selectList(null), response.getOutputStream());
            case "maps" -> excelUtil.exportMaps(mapInfoMapper.selectList(null), response.getOutputStream());
            case "bindings" -> {
                List<VehicleBigMap> bindings = bindingMapper.selectList(null);
                Map<Long, String> vehicleNames = vehicleMapper.selectList(null).stream()
                        .collect(Collectors.toMap(Vehicle::getId, Vehicle::getName));
                Map<Long, String> mapNames = mapInfoMapper.selectList(null).stream()
                        .collect(Collectors.toMap(MapInfo::getId, MapInfo::getName));
                excelUtil.exportBindings(bindings, vehicleNames, mapNames, response.getOutputStream());
            }
        }
    }
}
