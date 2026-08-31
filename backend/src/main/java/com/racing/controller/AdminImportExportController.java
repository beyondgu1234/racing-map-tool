package com.racing.controller;

import com.racing.service.AdminImportExportService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminImportExportController {

    private final AdminImportExportService importExportService;

    public AdminImportExportController(AdminImportExportService importExportService) {
        this.importExportService = importExportService;
    }

    @PostMapping("/import/{type}")
    public Map<String, String> importData(@PathVariable String type,
                                           @RequestParam("file") MultipartFile file) throws Exception {
        String result = importExportService.importData(type, file);
        return Map.of("message", result);
    }

    @GetMapping("/export/{type}")
    public void exportData(@PathVariable String type, HttpServletResponse response) throws Exception {
        importExportService.exportData(type, response);
    }
}