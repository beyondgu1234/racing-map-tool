package com.racingmap.service;

import com.racingmap.entity.CarGroup;
import com.racingmap.mapper.CarGroupMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class CarGroupService {

    @Autowired
    private CarGroupMapper carGroupMapper;

    @Cacheable(value = "groups", key = "'all'")
    public List<CarGroup> findAll() {
        return carGroupMapper.findAll();
    }

    @Cacheable(value = "groups", key = "#id")
    public CarGroup findById(Integer id) {
        return carGroupMapper.findById(id);
    }

    @CacheEvict(value = {"groups", "cars", "scores"}, allEntries = true)
    public int insert(CarGroup group) {
        return carGroupMapper.insert(group);
    }

    @CacheEvict(value = {"groups", "cars", "scores"}, allEntries = true)
    public int update(CarGroup group) {
        return carGroupMapper.update(group);
    }

    @CacheEvict(value = {"groups", "cars", "scores"}, allEntries = true)
    public int deleteById(Integer id) {
        return carGroupMapper.deleteById(id);
    }
}
