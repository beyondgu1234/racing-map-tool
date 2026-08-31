package com.racingmap.service;

import com.racingmap.entity.ScoreType;
import com.racingmap.mapper.ScoreTypeMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ScoreTypeService {

    @Autowired
    private ScoreTypeMapper scoreTypeMapper;

    @Cacheable(value = "scoreTypes", key = "'all'")
    public List<ScoreType> findAll() {
        return scoreTypeMapper.findAll();
    }

    @Cacheable(value = "scoreTypes", key = "#id")
    public ScoreType findById(Integer id) {
        return scoreTypeMapper.findById(id);
    }

    @Cacheable(value = "scoreTypes", key = "#name")
    public ScoreType findByName(String name) {
        return scoreTypeMapper.findByName(name);
    }

    @CacheEvict(value = {"scoreTypes", "scores"}, allEntries = true)
    public int insert(ScoreType scoreType) {
        return scoreTypeMapper.insert(scoreType);
    }

    @CacheEvict(value = {"scoreTypes", "scores"}, allEntries = true)
    public int update(ScoreType scoreType) {
        return scoreTypeMapper.update(scoreType);
    }

    @CacheEvict(value = {"scoreTypes", "scores"}, allEntries = true)
    public int deleteById(Integer id) {
        return scoreTypeMapper.deleteById(id);
    }
}
