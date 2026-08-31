package com.racing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.racing.dto.SeasonDto;
import com.racing.entity.MapInfo;
import com.racing.entity.Season;
import com.racing.entity.VehicleBigMap;
import com.racing.mapper.MapInfoMapper;
import com.racing.mapper.SeasonMapper;
import com.racing.mapper.VehicleBigMapMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AdminSeasonService {

    private final SeasonMapper seasonMapper;
    private final SeasonService seasonService;
    private final MapInfoMapper mapInfoMapper;
    private final VehicleBigMapMapper bindingMapper;

    public AdminSeasonService(SeasonMapper seasonMapper, SeasonService seasonService,
                               MapInfoMapper mapInfoMapper, VehicleBigMapMapper bindingMapper) {
        this.seasonMapper = seasonMapper;
        this.seasonService = seasonService;
        this.mapInfoMapper = mapInfoMapper;
        this.bindingMapper = bindingMapper;
    }

    public List<SeasonDto> getAll() {
        return seasonService.getAllSeasons();
    }

    public SeasonDto getById(Long id) {
        return seasonService.getSeasonById(id);
    }

    @Transactional
    public SeasonDto create(SeasonDto dto) {
        if (Boolean.TRUE.equals(dto.getIsCurrent())) {
            seasonMapper.update(null,
                    new LambdaUpdateWrapper<Season>().set(Season::getIsCurrent, false)
                            .eq(Season::getIsCurrent, true));
        }
        Season s = seasonService.toEntity(dto);
        seasonMapper.insert(s);
        return seasonService.toDto(s);
    }

    @Transactional
    public SeasonDto update(Long id, SeasonDto dto) {
        Season s = seasonMapper.selectById(id);
        if (s == null) {
            throw new RuntimeException("Season not found: " + id);
        }
        if (Boolean.TRUE.equals(dto.getIsCurrent()) && !Boolean.TRUE.equals(s.getIsCurrent())) {
            seasonMapper.update(null,
                    new LambdaUpdateWrapper<Season>().set(Season::getIsCurrent, false)
                            .eq(Season::getIsCurrent, true));
        }
        s.setName(dto.getName());
        s.setStartDate(dto.getStartDate());
        s.setEndDate(dto.getEndDate());
        s.setIsCurrent(dto.getIsCurrent());
        seasonMapper.updateById(s);
        return seasonService.toDto(s);
    }

    @Transactional
    public void delete(Long id) {
        Season s = seasonMapper.selectById(id);
        if (s == null) {
            throw new RuntimeException("Season not found: " + id);
        }
        bindingMapper.delete(new LambdaQueryWrapper<VehicleBigMap>().eq(VehicleBigMap::getSeasonId, id));
        mapInfoMapper.delete(new LambdaQueryWrapper<MapInfo>().eq(MapInfo::getSeasonId, id));
        seasonMapper.deleteById(id);
    }
}
