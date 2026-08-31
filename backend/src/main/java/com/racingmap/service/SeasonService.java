package com.racingmap.service;

import com.racingmap.entity.Season;
import com.racingmap.mapper.SeasonMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class SeasonService {

    @Autowired
    private SeasonMapper seasonMapper;

    @Cacheable(value = "seasons", key = "'all'")
    public List<Season> findAll() {
        return seasonMapper.findAll();
    }

    @Cacheable(value = "seasons", key = "#id")
    public Season findById(Integer id) {
        return seasonMapper.findById(id);
    }

    @Cacheable(value = "seasons", key = "'active'")
    public Season findActive() {
        return seasonMapper.findActive();
    }

    @CacheEvict(value = {"seasons", "seasonMaps", "scores"}, allEntries = true)
    public int insert(Season season) {
        return seasonMapper.insert(season);
    }

    @CacheEvict(value = {"seasons", "seasonMaps", "scores"}, allEntries = true)
    public int update(Season season) {
        return seasonMapper.update(season);
    }

    @CacheEvict(value = {"seasons", "seasonMaps", "scores"}, allEntries = true)
    public int activate(Integer id) {
        seasonMapper.clearActive();
        return seasonMapper.setActive(id);
    }

    @CacheEvict(value = {"seasons", "seasonMaps", "scores"}, allEntries = true)
    public int deleteById(Integer id) {
        return seasonMapper.deleteById(id);
    }
}
