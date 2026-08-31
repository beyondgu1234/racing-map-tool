package com.racing.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.racing.entity.User;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface UserMapper extends BaseMapper<User> {
}
