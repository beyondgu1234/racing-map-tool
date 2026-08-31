package com.racingmap.controller;

import com.racingmap.dto.OcrImportRequest;
import com.racingmap.service.OcrService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

/**
 * 图片识别导入:上传分数截图 → 解析 → 生成 Excel / 直接插入分数管理
 */
@RestController
@RequestMapping("/api/scores/ocr")
public class OcrController {

    @Autowired
    private OcrService ocrService;

    @PostMapping("/parse")
    public ResponseEntity<?> parse(
            @RequestParam("files") List<MultipartFile> files,
            @RequestParam Integer carId,
            @RequestParam(defaultValue = "5") Integer tier) {
        try {
            return ResponseEntity.ok(ocrService.parseImages(files, carId, tier));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.badRequest().body(Map.of("message", "图片解析失败: " + e.getMessage()));
        }
    }

    @PostMapping("/import")
    public ResponseEntity<?> importRows(@RequestBody OcrImportRequest request) {
        try {
            return ResponseEntity.ok(ocrService.importRows(request));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/export")
    public ResponseEntity<?> export(@RequestBody OcrImportRequest request) {
        try {
            byte[] bytes = ocrService.exportExcel(request);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=ocr_scores.xlsx")
                    .contentType(MediaType.parseMediaType(
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(bytes);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.badRequest().body(Map.of("message", "Excel 生成失败: " + e.getMessage()));
        }
    }
}
