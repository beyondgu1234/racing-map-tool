package com.racing.util;

import com.racing.dto.VehicleMapBindingDto;
import com.racing.entity.*;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.streaming.SXSSFWorkbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.io.OutputStream;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Component
public class ExcelUtil {

    public List<Season> importSeasons(InputStream is) throws Exception {
        List<Season> list = new ArrayList<>();
        try (Workbook wb = new XSSFWorkbook(is)) {
            Sheet sheet = wb.getSheetAt(0);
            for (int r = 1; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;
                Season s = new Season();
                s.setName(getCellString(row.getCell(0)));
                s.setIsCurrent(false);
                String start = getCellString(row.getCell(1));
                String end = getCellString(row.getCell(2));
                if (!start.isEmpty()) s.setStartDate(LocalDate.parse(start));
                if (!end.isEmpty()) s.setEndDate(LocalDate.parse(end));
                list.add(s);
            }
        }
        return list;
    }

    public List<Vehicle> importVehicles(InputStream is) throws Exception {
        List<Vehicle> list = new ArrayList<>();
        try (Workbook wb = new XSSFWorkbook(is)) {
            Sheet sheet = wb.getSheetAt(0);
            for (int r = 1; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;
                Vehicle v = new Vehicle();
                v.setName(getCellString(row.getCell(0)));
                v.setGroupType(Vehicle.GroupType.valueOf(getCellString(row.getCell(1)).toUpperCase()));
                v.setEcuMin((int) getCellNumeric(row.getCell(2)));
                v.setEcuMax((int) getCellNumeric(row.getCell(3)));
                v.setStatus(Vehicle.VehicleStatus.ENABLED);
                list.add(v);
            }
        }
        return list;
    }

    public List<MapInfo> importMaps(InputStream is) throws Exception {
        List<MapInfo> list = new ArrayList<>();
        try (Workbook wb = new XSSFWorkbook(is)) {
            Sheet sheet = wb.getSheetAt(0);
            for (int r = 1; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;
                MapInfo m = new MapInfo();
                m.setName(getCellString(row.getCell(0)));
                m.setSeasonId((long) getCellNumeric(row.getCell(1)));
                m.setIsBigPoint(true);
                list.add(m);
            }
        }
        return list;
    }

    public List<VehicleBigMap> importBindings(InputStream is) throws Exception {
        List<VehicleBigMap> list = new ArrayList<>();
        try (Workbook wb = new XSSFWorkbook(is)) {
            Sheet sheet = wb.getSheetAt(0);
            for (int r = 1; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;
                Long vehicleId = (long) getCellNumeric(row.getCell(0));
                Long seasonId = (long) getCellNumeric(row.getCell(1));
                String mapsStr = getCellString(row.getCell(2));
                if (!mapsStr.isEmpty()) {
                    for (String mid : mapsStr.split(",")) {
                        list.add(new VehicleBigMap(vehicleId, seasonId, Long.parseLong(mid.trim())));
                    }
                }
            }
        }
        return list;
    }

    public void exportSeasons(List<Season> seasons, OutputStream os) throws Exception {
        try (SXSSFWorkbook wb = new SXSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Seasons");
            Row header = sheet.createRow(0);
            header.createCell(0).setCellValue("Name");
            header.createCell(1).setCellValue("StartDate");
            header.createCell(2).setCellValue("EndDate");
            int r = 1;
            for (Season s : seasons) {
                Row row = sheet.createRow(r++);
                row.createCell(0).setCellValue(s.getName());
                row.createCell(1).setCellValue(s.getStartDate() != null ? s.getStartDate().toString() : "");
                row.createCell(2).setCellValue(s.getEndDate() != null ? s.getEndDate().toString() : "");
            }
            wb.write(os);
        }
    }

    public void exportVehicles(List<Vehicle> vehicles, OutputStream os) throws Exception {
        try (SXSSFWorkbook wb = new SXSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Vehicles");
            Row header = sheet.createRow(0);
            header.createCell(0).setCellValue("Name");
            header.createCell(1).setCellValue("GroupType");
            header.createCell(2).setCellValue("EcuMin");
            header.createCell(3).setCellValue("EcuMax");
            int r = 1;
            for (Vehicle v : vehicles) {
                Row row = sheet.createRow(r++);
                row.createCell(0).setCellValue(v.getName());
                row.createCell(1).setCellValue(v.getGroupType().name());
                row.createCell(2).setCellValue(v.getEcuMin());
                row.createCell(3).setCellValue(v.getEcuMax());
            }
            wb.write(os);
        }
    }

    public void exportMaps(List<MapInfo> maps, OutputStream os) throws Exception {
        try (SXSSFWorkbook wb = new SXSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Maps");
            Row header = sheet.createRow(0);
            header.createCell(0).setCellValue("Name");
            header.createCell(1).setCellValue("SeasonId");
            int r = 1;
            for (MapInfo m : maps) {
                Row row = sheet.createRow(r++);
                row.createCell(0).setCellValue(m.getName());
                row.createCell(1).setCellValue(m.getSeasonId());
            }
            wb.write(os);
        }
    }

    public void exportBindings(List<VehicleBigMap> bindings, Map<Long, String> vehicleNames,
                                Map<Long, String> mapNames, OutputStream os) throws Exception {
        try (SXSSFWorkbook wb = new SXSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Bindings");
            Row header = sheet.createRow(0);
            header.createCell(0).setCellValue("VehicleId");
            header.createCell(1).setCellValue("VehicleName");
            header.createCell(2).setCellValue("SeasonId");
            header.createCell(3).setCellValue("MapId");
            header.createCell(4).setCellValue("MapName");
            int r = 1;
            for (VehicleBigMap b : bindings) {
                Row row = sheet.createRow(r++);
                row.createCell(0).setCellValue(b.getVehicleId());
                row.createCell(1).setCellValue(vehicleNames.getOrDefault(b.getVehicleId(), ""));
                row.createCell(2).setCellValue(b.getSeasonId());
                row.createCell(3).setCellValue(b.getMapId());
                row.createCell(4).setCellValue(mapNames.getOrDefault(b.getMapId(), ""));
            }
            wb.write(os);
        }
    }

    private String getCellString(Cell cell) {
        if (cell == null) return "";
        cell.setCellType(CellType.STRING);
        return cell.getStringCellValue().trim();
    }

    private double getCellNumeric(Cell cell) {
        if (cell == null) return 0;
        cell.setCellType(CellType.NUMERIC);
        return cell.getNumericCellValue();
    }
}