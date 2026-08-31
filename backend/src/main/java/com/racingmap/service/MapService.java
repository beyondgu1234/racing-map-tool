package com.racingmap.service;

import com.racingmap.entity.GameMap;
import com.racingmap.mapper.MapMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class MapService {

    @Autowired
    private MapMapper mapMapper;

    @Cacheable(value = "maps", key = "'all'")
    public List<GameMap> findAll() {
        return mapMapper.findAll();
    }

    @Cacheable(value = "maps", key = "#id")
    public GameMap findById(Integer id) {
        return mapMapper.findById(id);
    }

    @Cacheable(value = "maps", key = "#name")
    public GameMap findByName(String name) {
        return mapMapper.findByName(name);
    }

    @Cacheable(value = "maps", key = "#name + '-' + #region")
    public GameMap findByNameAndRegion(String name, String region) {
        return mapMapper.findByNameAndRegion(name, region);
    }

    public List<GameMap> searchByName(String keyword) {
        return mapMapper.searchByName(keyword);
    }

    @CacheEvict(value = {"maps", "scores"}, allEntries = true)
    public int insert(GameMap gameMap) {
        return mapMapper.insert(gameMap);
    }

    @CacheEvict(value = {"maps", "scores"}, allEntries = true)
    public int update(GameMap gameMap) {
        return mapMapper.update(gameMap);
    }

    @CacheEvict(value = {"maps", "scores"}, allEntries = true)
    public int deleteById(Integer id) {
        return mapMapper.deleteById(id);
    }
}
