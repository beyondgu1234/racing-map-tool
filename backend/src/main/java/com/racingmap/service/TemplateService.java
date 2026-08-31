package com.racingmap.service;

import com.racingmap.entity.Car;
import com.racingmap.entity.CarGroup;
import com.racingmap.entity.GameMap;
import com.racingmap.entity.ScoreType;
import com.racingmap.entity.Season;
import com.racingmap.mapper.CarGroupMapper;
import com.racingmap.mapper.CarMapper;
import com.racingmap.mapper.MapMapper;
import com.racingmap.mapper.ScoreTypeMapper;
import com.racingmap.mapper.SeasonMapper;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddressList;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Excel 导入模板:根据最新车辆/地图/区域/评分类型/赛季生成带下拉选项的 .xlsx,
 * 并解析填写后的 Excel 供导入。
 */
@Service
public class TemplateService {

    private static final int DATA_START_ROW = 1; // Excel 第 2 行起
    private static final int DATA_END_ROW = 499; // 最多 498 行数据

    @Autowired
    private CarMapper carMapper;
    @Autowired
    private CarGroupMapper carGroupMapper;
    @Autowired
    private MapMapper mapMapper;
    @Autowired
    private ScoreTypeMapper scoreTypeMapper;
    @Autowired
    private SeasonMapper seasonMapper;

    public byte[] generate(String type) throws IOException {
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet dataSheet = wb.createSheet("数据");
            Sheet listSheet = wb.createSheet("选项");
            wb.setSheetHidden(wb.getSheetIndex(listSheet), true);

            // 在隐藏的"选项"表中填充各下拉列表,并记录每列范围
            Map<Integer, String> listRanges = new LinkedHashMap<>();
            fillList(listSheet, listRanges, 0, groups());
            fillList(listSheet, listRanges, 1, regions());
            fillList(listSheet, listRanges, 2, cars());
            fillList(listSheet, listRanges, 3, maps());
            fillList(listSheet, listRanges, 4, scoreTypes());
            fillList(listSheet, listRanges, 5, seasons());
            fillList(listSheet, listRanges, 6, new String[]{"0", "1", "2", "3", "4", "5"});
            fillList(listSheet, listRanges, 7, new String[]{"是", "否"});

            String[] headers;
            List<Dropdown> dropdowns = new ArrayList<>();
            switch (type == null ? "" : type.trim().toLowerCase()) {
                case "cars" -> {
                    headers = new String[]{"车辆名称", "组别", "品牌", "强度(1-10)", "热度(玩的人数)"};
                    dropdowns.add(new Dropdown(1, listRanges.get(0))); // 组别
                }
                case "maps" -> {
                    headers = new String[]{"地图名称", "区域", "描述"};
                    dropdowns.add(new Dropdown(1, listRanges.get(1))); // 区域
                }
                case "scores" -> {
                    headers = new String[]{"车辆名称", "地图名称", "地图区域", "阶数", "评分类型", "最佳圈速(分:秒.毫秒)", "最高分", "备注"};
                    dropdowns.add(new Dropdown(0, listRanges.get(2))); // 车辆
                    dropdowns.add(new Dropdown(1, listRanges.get(3))); // 地图
                    dropdowns.add(new Dropdown(2, listRanges.get(1))); // 区域
                    dropdowns.add(new Dropdown(3, listRanges.get(6))); // 阶数
                    dropdowns.add(new Dropdown(4, listRanges.get(4))); // 评分类型
                }
                case "season-maps" -> {
                    headers = new String[]{"赛季名称", "地图名称", "是否新图", "新图加分"};
                    dropdowns.add(new Dropdown(0, listRanges.get(5))); // 赛季
                    dropdowns.add(new Dropdown(1, listRanges.get(3))); // 地图
                    dropdowns.add(new Dropdown(2, listRanges.get(7))); // 是否新图
                }
                default -> throw new IllegalArgumentException("不支持的模板类型: " + type);
            }

            Row headerRow = dataSheet.createRow(0);
            CellStyle headerStyle = wb.createCellStyle();
            Font font = wb.createFont();
            font.setBold(true);
            headerStyle.setFont(font);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
                dataSheet.setColumnWidth(i, i >= 5 ? 16 * 256 : 18 * 256);
            }

            for (Dropdown d : dropdowns) {
                DataValidationHelper helper = dataSheet.getDataValidationHelper();
                DataValidationConstraint constraint = helper.createFormulaListConstraint(d.listRef);
                CellRangeAddressList range = new CellRangeAddressList(DATA_START_ROW, DATA_END_ROW, d.col, d.col);
                DataValidation validation = helper.createValidation(constraint, range);
                validation.setShowErrorBox(true);
                validation.createErrorBox("提示", "请从下拉列表中选择");
                dataSheet.addValidationData(validation);
            }
            return toBytes(wb);
        }
    }

    public List<Map<String, Object>> parse(String type, InputStream in) throws IOException {
        List<Map<String, Object>> rows = new ArrayList<>();
        try (Workbook wb = WorkbookFactory.create(in)) {
            Sheet sheet = wb.getSheetAt(0);
            if (sheet == null) {
                return rows;
            }
            Row header = sheet.getRow(0);
            if (header == null) {
                return rows;
            }
            DataFormatter formatter = new DataFormatter();
            String[] keys = headerKeys(type);
            for (int r = 1; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) {
                    continue;
                }
                Map<String, Object> map = new LinkedHashMap<>();
                boolean hasValue = false;
                for (int c = 0; c < keys.length; c++) {
                    Cell cell = row.getCell(c);
                    String value = cell == null ? "" : formatter.formatCellValue(cell).trim();
                    if (!value.isEmpty()) {
                        hasValue = true;
                    }
                    map.put(keys[c], value);
                }
                if (hasValue) {
                    rows.add(map);
                }
            }
        }
        return rows;
    }

    private String[] headerKeys(String type) {
        return switch (type == null ? "" : type.trim().toLowerCase()) {
            case "cars" -> new String[]{"name", "groupName", "brand", "strength", "popularity"};
            case "maps" -> new String[]{"name", "region", "description"};
            case "scores" -> new String[]{"carName", "mapName", "mapRegion", "tier", "scoreTypeName",
                    "bestLapTime", "bestScore", "comment"};
            case "season-maps" -> new String[]{"seasonName", "mapName", "isNewMap", "newMapBonus"};
            default -> throw new IllegalArgumentException("不支持的导入类型: " + type);
        };
    }

    private void fillList(Sheet sheet, Map<Integer, String> ranges, int col, String[] values) {
        // 注意:POI 的 createRow 在行已存在时会清空该行原有单元格,
        // 因此行存在时必须用 getRow,只有不存在时才 createRow
        Row r0 = sheet.getRow(0);
        if (r0 == null) {
            r0 = sheet.createRow(0);
        }
        r0.createCell(col).setCellValue("选项" + (col + 1));
        for (int i = 0; i < values.length; i++) {
            Row r = sheet.getRow(i + 1);
            if (r == null) {
                r = sheet.createRow(i + 1);
            }
            r.createCell(col).setCellValue(values[i]);
        }
        String column = Character.toString((char) ('A' + col));
        ranges.put(col, "选项!$" + column + "$2:$" + column + "$" + Math.max(values.length + 1, 2));
    }

    private String[] groups() {
        return carGroupMapper.findAll().stream().map(CarGroup::getName).toArray(String[]::new);
    }

    private String[] regions() {
        return mapMapper.findAll().stream().map(GameMap::getRegion)
                .filter(r -> r != null && !r.isBlank())
                .distinct().toArray(String[]::new);
    }

    private String[] cars() {
        return carMapper.findAll(false).stream().map(Car::getName).toArray(String[]::new);
    }

    private String[] maps() {
        return mapMapper.findAll().stream().map(GameMap::getName).toArray(String[]::new);
    }

    private String[] scoreTypes() {
        return scoreTypeMapper.findAll().stream().map(ScoreType::getName).toArray(String[]::new);
    }

    private String[] seasons() {
        return seasonMapper.findAll().stream().map(Season::getName).toArray(String[]::new);
    }

    private byte[] toBytes(XSSFWorkbook wb) throws IOException {
        try (java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
            wb.write(out);
            return out.toByteArray();
        }
    }

    private record Dropdown(int col, String listRef) {
    }
}
