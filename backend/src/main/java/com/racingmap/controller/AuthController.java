package com.racingmap.controller;

import com.racingmap.dto.ChangePasswordRequest;
import com.racingmap.dto.LoginRequest;
import com.racingmap.entity.AdminUser;
import com.racingmap.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    @Autowired
    private AuthService authService;

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        try {
            AdminUser user = authService.login(request.getUsername(), request.getPassword());
            return ResponseEntity.ok(Map.of(
                    "token", user.getToken(),
                    "username", user.getUsername(),
                    "expireAt", String.valueOf(user.getTokenExpireAt())
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(401).body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {
        authService.logout(extractToken(request));
        return ResponseEntity.ok(Map.of("message", "已退出登录"));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(HttpServletRequest request) {
        AdminUser user = authService.me(extractToken(request));
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("message", "未登录或登录已过期"));
        }
        return ResponseEntity.ok(Map.of("username", user.getUsername()));
    }

    @PostMapping("/password")
    public ResponseEntity<?> changePassword(@RequestBody ChangePasswordRequest request, HttpServletRequest http) {
        try {
            authService.changePassword(extractToken(http), request.getOldPassword(), request.getNewPassword());
            return ResponseEntity.ok(Map.of("message", "密码已修改,请重新登录"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    private String extractToken(HttpServletRequest request) {
        String auth = request.getHeader("Authorization");
        if (auth != null && auth.startsWith("Bearer ")) {
            return auth.substring(7);
        }
        return null;
    }
}
