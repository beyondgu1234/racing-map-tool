package com.racing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.racing.dto.SeasonDto;
import com.racing.entity.Season;
import com.racing.mapper.SeasonMapper;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class SeasonService {

    private final SeasonMapper seasonMapper;

    public SeasonService(SeasonMapper seasonMapper) {
        this.seasonMapper = seasonMapper;
    }

    public List<SeasonDto> getAllSeasons() {
        return seasonMapper.selectList(null).stream()
                .map(this::toDto)
                .toList();
    }

    public SeasonDto getCurrentSeason() {
        Season s = seasonMapper.selectOne(
                new LambdaQueryWrapper<Season>().eq(Season::getIsCurrent, true));
        if (s == null) {
            throw new RuntimeException("No current season set");
        }
        return toDto(s);
    }

    public SeasonDto getSeasonById(Long id) {
        Season s = seasonMapper.selectById(id);
        if (s == null) {
            throw new RuntimeException("Season not found: " + id);
        }
        return toDto(s);
    }

    public SeasonDto toDto(Season s) {
        return new SeasonDto(s.getId(), s.getName(), s.getStartDate(), s.getEndDate(), s.getIsCurrent());
    }

    public Season toEntity(SeasonDto dto) {
        Season s = new Season();
        s.setName(dto.getName());
        s.setStartDate(dto.getStartDate());
        s.setEndDate(dto.getEndDate());
        s.setIsCurrent(dto.getIsCurrent() != null ? dto.getIsCurrent() : false);
        return s;
    }
}
