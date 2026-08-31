package com.racingmap.service;

import com.racingmap.entity.Car;
import com.racingmap.mapper.CarMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class CarService {

    @Autowired
    private CarMapper carMapper;

    @Cacheable(value = "cars", key = "'all'")
    public List<Car> findAll() {
        return carMapper.findAll(false);
    }

    /** 查询页车辆列表:仅返回已录入大分图(评分类型 is_high_score=1)的车辆 */
    @Cacheable(value = "cars", key = "'query'")
    public List<Car> findAllForQuery() {
        return carMapper.findAll(true);
    }

    @Cacheable(value = "cars", key = "#id")
    public Car findById(Integer id) {
        return carMapper.findById(id);
    }

    public List<Car> findByGroupId(Integer groupId) {
        return carMapper.findByGroupId(groupId);
    }

    public List<Car> searchByName(String keyword) {
        return carMapper.searchByName(keyword);
    }

    @CacheEvict(value = {"cars", "scores"}, allEntries = true)
    public int insert(Car car) {
        return carMapper.insert(car);
    }

    @CacheEvict(value = {"cars", "scores"}, allEntries = true)
    public int update(Car car) {
        return carMapper.update(car);
    }

    @CacheEvict(value = {"cars", "scores"}, allEntries = true)
    public int deleteById(Integer id) {
        return carMapper.deleteById(id);
    }
}
