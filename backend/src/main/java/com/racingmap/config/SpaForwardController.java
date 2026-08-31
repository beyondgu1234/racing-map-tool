package com.racingmap.config;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * 前端 SPA 路由回退:非 /api 的未知路径统一转发到 index.html
 * (React Router 的 /admin 等路由由前端接管)
 */
@Controller
public class SpaForwardController {

    @GetMapping(value = {"/", "/{path:[^\\.]*}"})
    public Object forward(HttpServletRequest request) {
        if (request.getRequestURI().startsWith("/api")) {
            return ResponseEntity.notFound().build();
        }
        return "forward:/index.html";
    }

    @GetMapping({"/admin", "/admin/"})
    public String forwardAdmin() {
        return "forward:/admin/index.html";
    }

    @GetMapping("/admin/{path:[^\\.]*}")
    public String forwardAdminPath() {
        return "forward:/admin/index.html";
    }
}
