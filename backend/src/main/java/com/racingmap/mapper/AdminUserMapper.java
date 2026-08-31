package com.racingmap.mapper;

import com.racingmap.entity.AdminUser;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface AdminUserMapper {

    AdminUser findByUsername(String username);

    AdminUser findByToken(String token);

    int count();

    int insert(AdminUser user);

    int updateToken(AdminUser user);

    int clearToken(@Param("token") String token);

    int updatePassword(AdminUser user);
}
