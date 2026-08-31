package com.racingmap.service;

import com.racingmap.entity.SeasonMap;
import com.racingmap.mapper.SeasonMapMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class SeasonMapService {

    @Autowired
    private SeasonMapMapper seasonMapMapper;

    @Cacheable(value = "seasonMaps", key = "'season:' + #seasonId")
    public List<SeasonMap> findBySeasonId(Integer seasonId) {
        return seasonMapMapper.findBySeasonId(seasonId);
    }

    @Cacheable(value = "seasonMaps", key = "'new-map-ids'")
    public List<Integer> findNewMapIdsByActiveSeason() {
        return seasonMapMapper.findNewMapIdsByActiveSeason();
    }

    @CacheEvict(value = {"seasonMaps", "scores", "seasons"}, allEntries = true)
    public int upsert(SeasonMap seasonMap) {
        SeasonMap existing = seasonMapMapper.findBySeasonAndMap(seasonMap.getSeasonId(), seasonMap.getMapId());
        if (existing != null) {
            seasonMap.setId(existing.getId());
            return seasonMapMapper.update(seasonMap);
        }
        return seasonMapMapper.insert(seasonMap);
    }

    @CacheEvict(value = {"seasonMaps", "scores", "seasons"}, allEntries = true)
    public int deleteById(Integer id) {
        return seasonMapMapper.deleteById(id);
    }
}
