package com.racingmap.controller;

import com.racingmap.dto.ImportRequest;
import com.racingmap.dto.ImportResult;
import com.racingmap.service.ImportService;
import com.racingmap.service.TemplateService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/import")
public class ImportController {

    @Autowired
    private ImportService importService;

    @Autowired
    private TemplateService templateService;

    /**
     * 下载带下拉选项的 Excel 模板(选项来自最新车辆/地图/区域等)
     */
    @GetMapping("/template")
    public ResponseEntity<byte[]> template(@RequestParam String type) throws IOException {
        byte[] bytes = templateService.generate(type);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=template_" + type.trim().toLowerCase() + ".xlsx")
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }

    /**
     * 直接导入填写好的 Excel 模板
     */
    @PostMapping("/excel")
    public ResponseEntity<?> importExcel(@RequestParam String type, @RequestParam("file") MultipartFile file)
            throws IOException {
        try {
            List<Map<String, Object>> rows = templateService.parse(type, file.getInputStream());
            return ResponseEntity.ok(importService.importData(type.trim().toLowerCase(), rows));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping
    public ResponseEntity<ImportResult> importData(@RequestBody ImportRequest request) {
        if (request == null || request.getType() == null || request.getType().isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(importService.importData(request.getType().trim().toLowerCase(), request.getData()));
    }
}
