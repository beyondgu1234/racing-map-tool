package com.racingmap.mapper;

import com.racingmap.entity.Setting;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface SettingMapper {

    List<Setting> findAll();

    Setting findByKey(@Param("settingKey") String settingKey);

    int updateValue(@Param("settingKey") String settingKey, @Param("settingValue") String settingValue);

    int insert(Setting setting);
}
