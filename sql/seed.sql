-- 巅峰极速 大分图查询工具 - 示例数据(可选)
-- 说明:以下为演示用示例车辆/评分,可删除。正式使用请通过后台或"数据导入"维护自己的数据。
-- 重新初始化:DELETE FROM score; DELETE FROM car; DELETE FROM season_map WHERE id>0;

USE racingdb;

-- 组别确保存在
INSERT INTO `car_group` (`name`, `description`, `sort_order`)
SELECT '极限组', '顶级性能车辆', 1
WHERE NOT EXISTS (SELECT 1 FROM `car_group` WHERE `name` = '极限组');
INSERT INTO `car_group` (`name`, `description`, `sort_order`)
SELECT '性能组', '高性能车辆', 2
WHERE NOT EXISTS (SELECT 1 FROM `car_group` WHERE `name` = '性能组');
INSERT INTO `car_group` (`name`, `description`, `sort_order`)
SELECT '运动组', '运动型车辆', 3
WHERE NOT EXISTS (SELECT 1 FROM `car_group` WHERE `name` = '运动组');

-- 示例车辆(按组别)
INSERT INTO `car` (`name`, `group_id`, `brand`)
SELECT '法拉利 SF90', g.id, 'Ferrari'
FROM car_group g
WHERE g.name = '极限组' AND NOT EXISTS (SELECT 1 FROM car c WHERE c.name = '法拉利 SF90');
INSERT INTO `car` (`name`, `group_id`, `brand`)
SELECT '兰博基尼 Revuelto', g.id, 'Lamborghini'
FROM car_group g
WHERE g.name = '极限组' AND NOT EXISTS (SELECT 1 FROM car c WHERE c.name = '兰博基尼 Revuelto');
INSERT INTO `car` (`name`, `group_id`, `brand`)
SELECT '保时捷 911 GT3 RS', g.id, 'Porsche'
FROM car_group g
WHERE g.name = '性能组' AND NOT EXISTS (SELECT 1 FROM car c WHERE c.name = '保时捷 911 GT3 RS');
INSERT INTO `car` (`name`, `group_id`, `brand`)
SELECT '日产 GT-R Nismo', g.id, 'Nissan'
FROM car_group g
WHERE g.name = '性能组' AND NOT EXISTS (SELECT 1 FROM car c WHERE c.name = '日产 GT-R Nismo');
INSERT INTO `car` (`name`, `group_id`, `brand`)
SELECT '本田 Civic Type R', g.id, 'Honda'
FROM car_group g
WHERE g.name = '运动组' AND NOT EXISTS (SELECT 1 FROM car c WHERE c.name = '本田 Civic Type R');
INSERT INTO `car` (`name`, `group_id`, `brand`)
SELECT '大众 Golf R', g.id, 'Volkswagen'
FROM car_group g
WHERE g.name = '运动组' AND NOT EXISTS (SELECT 1 FROM car c WHERE c.name = '大众 Golf R');

-- 示例强度与热度(可选)
UPDATE `car` SET `strength` = 9, `popularity` = 8600 WHERE `name` = '法拉利 SF90';
UPDATE `car` SET `strength` = 8, `popularity` = 7200 WHERE `name` = '兰博基尼 Revuelto';
UPDATE `car` SET `strength` = 8, `popularity` = 9800 WHERE `name` = '保时捷 911 GT3 RS';
UPDATE `car` SET `strength` = 7, `popularity` = 6500 WHERE `name` = '日产 GT-R Nismo';
UPDATE `car` SET `strength` = 6, `popularity` = 11300 WHERE `name` = '本田 Civic Type R';
UPDATE `car` SET `strength` = 5, `popularity` = 7800 WHERE `name` = '大众 Golf R';

-- 示例地图区域(官方数据由玩家自行维护)
UPDATE `map` SET `region` = '旧金山' WHERE `name` = '旧金山湾区赛道';
UPDATE `map` SET `region` = '芝加哥' WHERE `name` = '芝加哥街道赛';
UPDATE `map` SET `region` = '印第安纳波利斯' WHERE `name` = '印第安纳波利斯赛车场';
UPDATE `map` SET `region` = '科罗拉多' WHERE `name` = '科罗拉多拉力赛';
UPDATE `map` SET `region` = '迈阿密' WHERE `name` = '迈阿密海岸公路';
UPDATE `map` SET `region` = '东京' WHERE `name` = '东京高速公路';
UPDATE `map` SET `region` = '阿尔卑斯' WHERE `name` = '阿尔卑斯山道';
UPDATE `map` SET `region` = '撒哈拉' WHERE `name` = '撒哈拉沙漠拉力赛';

-- 示例:旧金山区域的地图(观光环道、摩天轮)
INSERT INTO `map` (`name`, `region`, `description`)
SELECT '观光环道', '旧金山', '示例:旧金山区域观光环道'
WHERE NOT EXISTS (SELECT 1 FROM `map` WHERE `name` = '观光环道');
INSERT INTO `map` (`name`, `region`, `description`)
SELECT '摩天轮', '旧金山', '示例:旧金山区域摩天轮'
WHERE NOT EXISTS (SELECT 1 FROM `map` WHERE `name` = '摩天轮');

-- 赛季地图:把"东京高速公路""芝加哥街道赛"设为 S1 新图并加分
INSERT INTO `season_map` (`season_id`, `map_id`, `is_new_map`, `new_map_bonus`)
SELECT s.id, m.id, 1, 100
FROM season s, map m
WHERE s.is_active = 1 AND m.name IN ('东京高速公路', '芝加哥街道赛')
ON DUPLICATE KEY UPDATE
  is_new_map = 1,
  new_map_bonus = 100;

-- 示例评分:满阶(5阶)大分图情况
-- 法拉利 SF90:大分图 = 东京高速公路 / 芝加哥街道赛 / 印第安纳波利斯;优势图 = 旧金山湾区
INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 128.500, 1520, '弯道高速图,满阶优势大'
FROM car c, map m, score_type st
WHERE c.name='法拉利 SF90' AND m.name='东京高速公路' AND st.name='大分图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 145.200, 1480, '街道赛直道多'
FROM car c, map m, score_type st
WHERE c.name='法拉利 SF90' AND m.name='芝加哥街道赛' AND st.name='大分图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 105.800, 1450, '传统赛道'
FROM car c, map m, score_type st
WHERE c.name='法拉利 SF90' AND m.name='印第安纳波利斯赛车场' AND st.name='大分图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 152.300, 1420, '城市图,优势一般偏上'
FROM car c, map m, score_type st
WHERE c.name='法拉利 SF90' AND m.name='旧金山湾区赛道' AND st.name='优势图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

-- 保时捷 911 GT3 RS:大分图 = 阿尔卑斯山道 / 旧金山湾区
INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 175.600, 1500, '山道操控好'
FROM car c, map m, score_type st
WHERE c.name='保时捷 911 GT3 RS' AND m.name='阿尔卑斯山道' AND st.name='大分图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 150.100, 1440, '湾区节奏合适'
FROM car c, map m, score_type st
WHERE c.name='保时捷 911 GT3 RS' AND m.name='旧金山湾区赛道' AND st.name='大分图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

-- 本田 Civic Type R:大分图 = 科罗拉多拉力赛 / 迈阿密海岸公路
INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 190.300, 1460, '拉力轻快'
FROM car c, map m, score_type st
WHERE c.name='本田 Civic Type R' AND m.name='科罗拉多拉力赛' AND st.name='大分图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 160.800, 1430, '海岸公路灵动'
FROM car c, map m, score_type st
WHERE c.name='本田 Civic Type R' AND m.name='迈阿密海岸公路' AND st.name='大分图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

-- 大众 Golf R:与本田共同大分图 = 科罗拉多拉力赛;运动组低分图 = 印第安纳波利斯
INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 192.100, 1440, '拉力稳定'
FROM car c, map m, score_type st
WHERE c.name='大众 Golf R' AND m.name='科罗拉多拉力赛' AND st.name='大分图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 1280, '大直道,小车吃亏'
FROM car c, map m, score_type st
WHERE c.name='大众 Golf R' AND m.name='印第安纳波利斯赛车场' AND st.name='劣势图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);

-- 低阶示例:2阶 Civic 在科罗拉多有数据,其余图回退满阶展示
INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_lap_time`, `best_score`, `comment`)
SELECT c.id, m.id, 2, st.id, 205.400, 1380, '2阶拉力也能打'
FROM car c, map m, score_type st
WHERE c.name='本田 Civic Type R' AND m.name='科罗拉多拉力赛' AND st.name='优势图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=2);

-- 满阶 Civic 在印第安纳波利斯为劣势图(与 Golf 一起演示"建议禁用")
INSERT INTO `score` (`car_id`, `map_id`, `tier`, `score_type_id`, `best_score`, `comment`)
SELECT c.id, m.id, 5, st.id, 1290, '大直道,运动组吃亏'
FROM car c, map m, score_type st
WHERE c.name='本田 Civic Type R' AND m.name='印第安纳波利斯赛车场' AND st.name='劣势图'
  AND NOT EXISTS (SELECT 1 FROM score s WHERE s.car_id=c.id AND s.map_id=m.id AND s.tier=5);
