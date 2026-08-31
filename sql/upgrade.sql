-- 巅峰极速 大分图查询工具 - 升级脚本(在既有 racingdb 上执行,幂等,兼容新旧表结构)
-- 2026-08-16: 增加车辆阶数(0-5)、圈速、实际最高分、赛季、赛季地图、系统参数

USE racingdb;

-- 0) 辅助过程:列不存在时才添加
DROP PROCEDURE IF EXISTS add_column_if_not_exists;
DELIMITER //
CREATE PROCEDURE add_column_if_not_exists(IN tbl VARCHAR(64), IN col VARCHAR(64), IN ddl VARCHAR(255))
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = tbl AND COLUMN_NAME = col
  ) THEN
    SET @sql = CONCAT('ALTER TABLE `', tbl, '` ADD COLUMN ', ddl);
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END//
DELIMITER ;

-- 1) 地图表:移除官方维护的基础分/参考圈速(不对外公开),增加区域字段
DROP PROCEDURE IF EXISTS migrate_map_schema;
DELIMITER //
CREATE PROCEDURE migrate_map_schema()
BEGIN
  DECLARE has_base INT;
  DECLARE has_ref INT;
  DECLARE has_region INT;
  DECLARE has_adjust INT;
  DECLARE has_name_uk INT;
  DECLARE has_uk_nr INT;

  SELECT COUNT(*) INTO has_base FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'map' AND COLUMN_NAME = 'base_score';
  SELECT COUNT(*) INTO has_ref FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'map' AND COLUMN_NAME = 'reference_time';
  SELECT COUNT(*) INTO has_region FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'map' AND COLUMN_NAME = 'region';
  SELECT COUNT(*) INTO has_adjust FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'season_map' AND COLUMN_NAME = 'base_score_adjust';
  SELECT COUNT(*) INTO has_name_uk FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'map' AND INDEX_NAME = 'name' AND NON_UNIQUE = 0;
  SELECT COUNT(*) INTO has_uk_nr FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'map' AND INDEX_NAME = 'uk_map_name_region';

  IF has_base = 1 THEN
    ALTER TABLE `map` DROP COLUMN `base_score`;
  END IF;
  IF has_ref = 1 THEN
    ALTER TABLE `map` DROP COLUMN `reference_time`;
  END IF;
  IF has_region = 0 THEN
    ALTER TABLE `map` ADD COLUMN `region` VARCHAR(100) NOT NULL DEFAULT '' COMMENT '区域(如:旧金山、芝加哥)' AFTER `name`;
  END IF;
  IF has_adjust = 1 THEN
    ALTER TABLE `season_map` DROP COLUMN `base_score_adjust`;
  END IF;
  IF has_name_uk = 1 THEN
    ALTER TABLE `map` DROP INDEX `name`;
  END IF;
  IF has_uk_nr = 0 THEN
    ALTER TABLE `map` ADD UNIQUE KEY `uk_map_name_region` (`name`, `region`);
    ALTER TABLE `map` ADD KEY `idx_map_name` (`name`);
  END IF;
END//
DELIMITER ;
CALL migrate_map_schema();
DROP PROCEDURE IF EXISTS migrate_map_schema;

-- 1.1) 车辆表:增加强度与热度字段
DROP PROCEDURE IF EXISTS migrate_car_schema;
DELIMITER //
CREATE PROCEDURE migrate_car_schema()
BEGIN
  DECLARE has_strength INT;
  DECLARE has_popularity INT;
  SELECT COUNT(*) INTO has_strength FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'car' AND COLUMN_NAME = 'strength';
  SELECT COUNT(*) INTO has_popularity FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'car' AND COLUMN_NAME = 'popularity';
  IF has_strength = 0 THEN
    ALTER TABLE `car` ADD COLUMN `strength` INT NOT NULL DEFAULT 0 COMMENT '强度值(1-10,越大越强)' AFTER `brand`;
  END IF;
  IF has_popularity = 0 THEN
    ALTER TABLE `car` ADD COLUMN `popularity` INT NOT NULL DEFAULT 0 COMMENT '热度/玩的人数' AFTER `strength`;
  END IF;
END//
DELIMITER ;
CALL migrate_car_schema();
DROP PROCEDURE IF EXISTS migrate_car_schema;

-- 2) score 表:旧结构(score 数值列)迁移为 score_type_id,并补充阶数/圈速/实际分
DROP PROCEDURE IF EXISTS migrate_score_schema;
DELIMITER //
CREATE PROCEDURE migrate_score_schema()
BEGIN
  DECLARE has_old_score_col INT;
  DECLARE has_score_type_col INT;
  DECLARE has_old_uk INT;
  DECLARE has_new_uk INT;

  SELECT COUNT(*) INTO has_old_score_col FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'score' AND COLUMN_NAME = 'score';
  SELECT COUNT(*) INTO has_score_type_col FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'score' AND COLUMN_NAME = 'score_type_id';

  IF has_old_score_col = 1 AND has_score_type_col = 0 THEN
    ALTER TABLE `score` CHANGE COLUMN `score` `score_type_id` INT NOT NULL COMMENT '评分类型ID';
  ELSEIF has_old_score_col = 0 AND has_score_type_col = 0 THEN
    ALTER TABLE `score` ADD COLUMN `score_type_id` INT NOT NULL DEFAULT 1 COMMENT '评分类型ID' AFTER `map_id`;
  END IF;

  SELECT COUNT(*) INTO has_old_uk FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'score' AND INDEX_NAME = 'uk_car_map';
  SELECT COUNT(*) INTO has_new_uk FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'score' AND INDEX_NAME = 'uk_car_map_tier';

  IF has_old_uk = 1 THEN
    ALTER TABLE `score` DROP INDEX `uk_car_map`;
  END IF;
  IF has_new_uk = 0 THEN
    ALTER TABLE `score` ADD UNIQUE KEY `uk_car_map_tier` (`car_id`, `map_id`, `tier`);
  END IF;
END//
DELIMITER ;

CALL add_column_if_not_exists('score', 'tier', '`tier` INT NOT NULL DEFAULT 0 COMMENT ''车辆阶数(0-5)'' AFTER `map_id`');
CALL add_column_if_not_exists('score', 'best_lap_time', '`best_lap_time` DECIMAL(8,3) DEFAULT NULL COMMENT ''最佳圈速(秒)'' AFTER `score_type_id`');
CALL add_column_if_not_exists('score', 'best_score', '`best_score` INT DEFAULT NULL COMMENT ''实际最高分(录入)'' AFTER `best_lap_time`');

CALL migrate_score_schema();
DROP PROCEDURE IF EXISTS migrate_score_schema;

-- 3) 赛季表
CREATE TABLE IF NOT EXISTS `season` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL UNIQUE COMMENT '赛季名称',
  `start_date` DATE DEFAULT NULL COMMENT '开始日期',
  `end_date` DATE DEFAULT NULL COMMENT '结束日期',
  `is_active` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否当前赛季(同时只有一个为1)',
  `sort_order` INT DEFAULT 0 COMMENT '排序',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='排位赛赛季';

-- 4) 赛季地图表
CREATE TABLE IF NOT EXISTS `season_map` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `season_id` INT NOT NULL COMMENT '赛季ID',
  `map_id` INT NOT NULL COMMENT '地图ID',
  `is_new_map` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否赛季新图(享受新图加分)',
  `new_map_bonus` INT NOT NULL DEFAULT 0 COMMENT '新图加分',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`season_id`) REFERENCES `season`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`map_id`) REFERENCES `map`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uk_season_map` (`season_id`, `map_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='赛季地图分数调整';

-- 5) 系统参数表
CREATE TABLE IF NOT EXISTS `setting` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `setting_key` VARCHAR(100) NOT NULL UNIQUE COMMENT '参数键',
  `setting_value` VARCHAR(255) NOT NULL DEFAULT '' COMMENT '参数值',
  `description` VARCHAR(255) DEFAULT '' COMMENT '说明',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统参数';

-- 5.1) 后台管理员表
CREATE TABLE IF NOT EXISTS `admin_user` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE COMMENT '用户名',
  `password_hash` VARCHAR(255) NOT NULL COMMENT '密码哈希(salt:hash, PBKDF2)',
  `token` VARCHAR(100) DEFAULT NULL COMMENT '登录令牌',
  `token_expire_at` DATETIME DEFAULT NULL COMMENT '令牌过期时间',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='后台管理员';

-- 6) 初始系统参数
INSERT INTO `setting` (`setting_key`, `setting_value`, `description`) VALUES
('full_tier', '5', '满阶(0-5):查询阶数无数据时回退展示该阶数据')
ON DUPLICATE KEY UPDATE `setting_key` = `setting_key`;

-- 7) 示例赛季(如无任何赛季则创建)
INSERT INTO `season` (`name`, `is_active`, `sort_order`)
SELECT 'S1 赛季', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM `season`);

-- 8) 为示例赛季初始化所有地图
INSERT INTO `season_map` (`season_id`, `map_id`, `is_new_map`, `new_map_bonus`)
SELECT s.id, m.id, 0, 0
FROM `season` s
CROSS JOIN `map` m
WHERE s.is_active = 1
ON DUPLICATE KEY UPDATE `new_map_bonus` = `new_map_bonus`;

-- 9) 评分类型调整(2026-08-19):
--    保留 赛季图/大分图/优势图/一般/劣势图,移除 完全不推荐;
--    新自动分档规则由后端「按分档重算评分类型」按钮执行(最高分-5 内为大分图,
--    再往下 5 内为优势图,再往下 5 内为一般,其余为劣势图)。
INSERT INTO `score_type` (`name`, `score_value`, `color`, `is_high_score`, `sort_order`) VALUES
('赛季图', 5, '#053197', 1, 0)
ON DUPLICATE KEY UPDATE `name` = `name`;
UPDATE `score_type` SET `score_value` = 5, `color` = '#f5222d', `is_high_score` = 1, `sort_order` = 1 WHERE `name` = '大分图';
UPDATE `score_type` SET `score_value` = 4, `color` = '#fa8c16', `is_high_score` = 1, `sort_order` = 2 WHERE `name` = '优势图';
UPDATE `score_type` SET `score_value` = 3, `color` = '#52c41a', `is_high_score` = 0, `sort_order` = 3 WHERE `name` = '一般';
UPDATE `score_type` SET `score_value` = 2, `color` = '#999999', `is_high_score` = 0, `sort_order` = 4 WHERE `name` = '劣势图';

-- 移除「完全不推荐」:先把引用它的评分安全迁移到「劣势图」,再删除类型,
-- 避免外键级联误删评分(精确的分档重算由后端按钮完成)。
UPDATE `score` s
JOIN `score_type` st ON s.score_type_id = st.id
LEFT JOIN `score_type` fallback ON fallback.name = '劣势图'
SET s.score_type_id = COALESCE(fallback.id, s.score_type_id)
WHERE st.name = '完全不推荐';
DELETE FROM `score_type` WHERE `name` = '完全不推荐';

-- 10) 新增系统参数(2026-08-19):底部版权/备案号、查询页排位禁图识别开关
INSERT INTO `setting` (`setting_key`, `setting_value`, `description`) VALUES
('site_copyright', '© 2026 巅峰极速大分图查询工具', '网站底部版权信息'),
('site_icp', '', '网站备案号(如:沪ICP备xxxxxxxx号,留空不显示)'),
('ban_ocr_enabled', '1', '查询页排位禁图识别开关:1=开启,0=关闭')
ON DUPLICATE KEY UPDATE `setting_key` = `setting_key`;

-- 11) 公告/更新记录表(2026-08-19):前台悬浮按钮展示,后台可管理
CREATE TABLE IF NOT EXISTS `content_item` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `type` VARCHAR(20) NOT NULL COMMENT '类型:announcement=公告, update=更新记录',
  `title` VARCHAR(200) NOT NULL COMMENT '标题',
  `content` TEXT NOT NULL COMMENT '正文',
  `is_enabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否展示',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '排序(越大越靠前)',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY `idx_type_enabled` (`type`, `is_enabled`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='公告/更新记录';

-- 12) 按分档规则重算非赛季图评分类型(2026-08-19,幂等,与后台「按分档重算评分类型」按钮一致):
--     每辆车每个阶数内,除赛季新图(赛季图)外:
--     最高分-5 分及以内 → 大分图;再往下 5 分及以内 → 优势图;
--     再往下 5 分及以内 → 一般;其余 → 劣势图。
CREATE TEMPORARY TABLE tmp_car_tier_max AS
SELECT s.car_id, s.tier, MAX(s.best_score) AS max_score
FROM score s
LEFT JOIN season_map sm ON sm.map_id = s.map_id AND sm.is_new_map = 1
  AND sm.season_id = (SELECT id FROM season WHERE is_active = 1 LIMIT 1)
WHERE s.best_score IS NOT NULL AND sm.id IS NULL
GROUP BY s.car_id, s.tier;

UPDATE score s
LEFT JOIN season_map sm ON sm.map_id = s.map_id AND sm.is_new_map = 1
  AND sm.season_id = (SELECT id FROM season WHERE is_active = 1 LIMIT 1)
JOIN tmp_car_tier_max m ON m.car_id = s.car_id AND m.tier = s.tier
SET s.score_type_id = CASE
  WHEN sm.id IS NOT NULL THEN (SELECT id FROM score_type WHERE name = '赛季图')
  WHEN s.best_score IS NULL THEN s.score_type_id
  WHEN s.best_score >= m.max_score - 5 THEN (SELECT id FROM score_type WHERE name = '大分图')
  WHEN s.best_score >= m.max_score - 10 THEN (SELECT id FROM score_type WHERE name = '优势图')
  WHEN s.best_score >= m.max_score - 15 THEN (SELECT id FROM score_type WHERE name = '一般')
  ELSE (SELECT id FROM score_type WHERE name = '劣势图')
END;

DROP TEMPORARY TABLE IF EXISTS tmp_car_tier_max;

-- 13) 新增系统参数(2026-08-20):图片识别最高分上限(无默认值,由管理员在系统参数页配置)
INSERT INTO `setting` (`setting_key`, `setting_value`, `description`) VALUES
('ocr_max_score', '', '图片识别最高分上限(正整数,超过即视为识别错误;无默认值,请按当前游戏实际配置)')
ON DUPLICATE KEY UPDATE `setting_key` = `setting_key`;

-- 14) 访客统计表(2026-08-31):Redis 实时计数,后端定时把当日/昨日数据刷入本表
CREATE TABLE IF NOT EXISTS `visitor_stat` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `stat_date` DATE NOT NULL UNIQUE COMMENT '统计日期',
  `pv` BIGINT NOT NULL DEFAULT 0 COMMENT '浏览量(页面访问次数)',
  `uv` BIGINT NOT NULL DEFAULT 0 COMMENT '独立访客数(HyperLogLog 估算)',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='访客统计';

DROP PROCEDURE IF EXISTS add_column_if_not_exists;
