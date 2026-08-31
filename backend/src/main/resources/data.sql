-- Regions
INSERT IGNORE INTO region (id, name) VALUES
(1, '芝加哥'),
(2, '东京'),
(3, '洛杉矶'),
(4, '巴黎'),
(5, '伦敦'),
(6, '悉尼'),
(7, '迪拜'),
(8, '纽约'),
(9, '上海'),
(10, '摩纳哥');

-- Seasons
INSERT IGNORE INTO season (id, name, start_date, end_date, is_current) VALUES
(1, 'S1 狂飙赛季', '2024-01-01', '2024-06-30', TRUE),
(2, 'S2 极速赛季', '2024-07-01', '2024-12-31', FALSE);

-- Vehicles: 3 groups, all enabled
INSERT IGNORE INTO vehicle (id, name, group_type, ecu_min, ecu_max, icon_url, status) VALUES
(1, '法拉利F8', 'EXTREME', 0, 5, NULL, 'ENABLED'),
(2, '兰博基尼Aventador', 'EXTREME', 0, 5, NULL, 'ENABLED'),
(3, '迈凯伦720S', 'PERFORMANCE', 0, 5, NULL, 'ENABLED'),
(4, '保时捷911', 'PERFORMANCE', 0, 5, NULL, 'ENABLED'),
(5, '宝马M4', 'SPORT', 0, 5, NULL, 'ENABLED'),
(6, '奥迪RS7', 'SPORT', 0, 5, NULL, 'ENABLED'),
(7, '奔驰AMG GT', 'EXTREME', 0, 5, NULL, 'ENABLED');

-- Maps for Season 1
INSERT IGNORE INTO map_info (id, name, season_id, region_id, is_big_point) VALUES
(1, '芝加哥-夜雨', 1, 1, TRUE),
(2, '东京-高速环状', 1, 2, TRUE),
(3, '洛杉矶-日落', 1, 3, TRUE),
(4, '巴黎-凯旋门', 1, 4, TRUE),
(5, '伦敦-泰晤士', 1, 5, TRUE),
(6, '悉尼-海港', 1, 6, TRUE),
(7, '迪拜-沙漠', 1, 7, TRUE);

-- Maps for Season 2
INSERT IGNORE INTO map_info (id, name, season_id, region_id, is_big_point) VALUES
(8, '纽约-时代广场', 2, 8, TRUE),
(9, '上海-外滩', 2, 9, TRUE),
(10, '摩纳哥-蒙特卡洛', 2, 10, TRUE);

-- Ensure region_id is set for existing rows (in case INSERT IGNORE skipped them)
UPDATE map_info SET region_id = 1 WHERE id = 1;
UPDATE map_info SET region_id = 2 WHERE id = 2;
UPDATE map_info SET region_id = 3 WHERE id = 3;
UPDATE map_info SET region_id = 4 WHERE id = 4;
UPDATE map_info SET region_id = 5 WHERE id = 5;
UPDATE map_info SET region_id = 6 WHERE id = 6;
UPDATE map_info SET region_id = 7 WHERE id = 7;
UPDATE map_info SET region_id = 8 WHERE id = 8;
UPDATE map_info SET region_id = 9 WHERE id = 9;
UPDATE map_info SET region_id = 10 WHERE id = 10;

-- Vehicle-Map bindings for Season 1
INSERT IGNORE INTO vehicle_big_map (id, vehicle_id, season_id, map_id) VALUES
(1, 1, 1, 1),
(2, 1, 1, 2),
(3, 1, 1, 3),
(4, 2, 1, 1),
(5, 2, 1, 2),
(6, 2, 1, 4),
(7, 2, 1, 5),
(8, 3, 1, 1),
(9, 3, 1, 2),
(10, 3, 1, 3),
(11, 3, 1, 5),
(12, 4, 1, 3),
(13, 4, 1, 6),
(14, 4, 1, 7),
(15, 5, 1, 1),
(16, 5, 1, 2),
(17, 6, 1, 4),
(18, 6, 1, 5),
(19, 6, 1, 6),
(20, 6, 1, 7);

-- Vehicle-Map bindings for Season 2
INSERT IGNORE INTO vehicle_big_map (id, vehicle_id, season_id, map_id) VALUES
(21, 1, 2, 8),
(22, 1, 2, 9),
(23, 2, 2, 8),
(24, 2, 2, 10),
(25, 3, 2, 9),
(26, 3, 2, 10);

-- Admin user: admin / 980311
INSERT IGNORE INTO admin_user (id, username, password, role) VALUES
(1, 'admin', '$2b$10$7lDsa35pxXFmh9B5LJMaVeos/J0eDKNisqfdzeT3ocMI7KiB3yMWy', 'SUPER_ADMIN');
