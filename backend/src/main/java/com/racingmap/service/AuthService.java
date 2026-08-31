package com.racingmap.service;

import com.racingmap.entity.AdminUser;
import com.racingmap.mapper.AdminUserMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class AuthService implements ApplicationRunner {

    @Autowired
    private AdminUserMapper adminUserMapper;

    public AdminUser login(String username, String password) {
        AdminUser user = adminUserMapper.findByUsername(username);
        if (user == null || !PasswordHasher.verify(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("用户名或密码错误");
        }
        String token = UUID.randomUUID().toString().replace("-", "");
        user.setToken(token);
        user.setTokenExpireAt(LocalDateTime.now().plusDays(7));
        adminUserMapper.updateToken(user);
        return user;
    }

    public AdminUser me(String token) {
        if (token == null || token.isBlank()) {
            return null;
        }
        AdminUser user = adminUserMapper.findByToken(token);
        if (user == null || user.getTokenExpireAt() == null || !user.getTokenExpireAt().isAfter(LocalDateTime.now())) {
            return null;
        }
        return user;
    }

    public boolean isValidToken(String token) {
        return me(token) != null;
    }

    public void logout(String token) {
        if (token != null && !token.isBlank()) {
            adminUserMapper.clearToken(token);
        }
    }

    public void changePassword(String token, String oldPassword, String newPassword) {
        AdminUser user = me(token);
        if (user == null) {
            throw new IllegalArgumentException("登录已过期,请重新登录");
        }
        if (!PasswordHasher.verify(oldPassword, user.getPasswordHash())) {
            throw new IllegalArgumentException("原密码错误");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new IllegalArgumentException("新密码至少 6 位");
        }
        user.setPasswordHash(PasswordHasher.hash(newPassword));
        adminUserMapper.updatePassword(user);
    }

    @Override
    public void run(ApplicationArguments args) {
        // 首次启动自动创建默认管理员 admin/admin123
        if (adminUserMapper.count() == 0) {
            AdminUser user = new AdminUser();
            user.setUsername("admin");
            user.setPasswordHash(PasswordHasher.hash("admin123"));
            adminUserMapper.insert(user);
        }
    }
}
