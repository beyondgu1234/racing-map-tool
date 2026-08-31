package com.racingmap.service;

import com.racingmap.entity.Setting;
import com.racingmap.mapper.SettingMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class SettingService {

    @Autowired
    private SettingMapper settingMapper;

    @Cacheable(value = "settings", key = "'all'")
    public List<Setting> findAll() {
        return settingMapper.findAll();
    }

    @Cacheable(value = "settings", key = "#key")
    public Setting findByKey(String key) {
        return settingMapper.findByKey(key);
    }

    @CacheEvict(value = "settings", allEntries = true)
    public int update(Setting setting) {
        Setting existing = settingMapper.findByKey(setting.getSettingKey());
        if (existing == null) {
            return settingMapper.insert(setting);
        }
        return settingMapper.updateValue(setting.getSettingKey(), setting.getSettingValue());
    }
}
