-- 巅峰极速 大分图查询工具 数据库初始化脚本
-- 使用前请先创建数据库: CREATE DATABASE racing_map CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 组别表（如：极限组、性能组、运动组）
CREATE TABLE IF NOT EXISTS `car_group` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(50) NOT NULL UNIQUE COMMENT '组别名称',
  `description` VARCHAR(255) DEFAULT '' COMMENT '描述',
  `sort_order` INT DEFAULT 0 COMMENT '排序',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='车辆组别';

-- 车辆表
CREATE TABLE IF NOT EXISTS `car` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL COMMENT '车辆名称',
  `group_id` INT NOT NULL COMMENT '所属组别',
  `brand` VARCHAR(50) DEFAULT '' COMMENT '品牌',
  `strength` INT NOT NULL DEFAULT 0 COMMENT '强度值(1-10,越大越强)',
  `popularity` INT NOT NULL DEFAULT 0 COMMENT '热度/玩的人数',
  `image_url` VARCHAR(500) DEFAULT '' COMMENT '图片URL',
  `description` VARCHAR(500) DEFAULT '' COMMENT '描述',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`group_id`) REFERENCES `car_group`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='车辆';

CREATE TABLE IF NOT EXISTS `map` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL COMMENT '地图名称',
  `region` VARCHAR(100) NOT NULL DEFAULT '' COMMENT '区域(如:旧金山、芝加哥)',
  `description` VARCHAR(500) DEFAULT '' COMMENT '描述',
  `image_url` VARCHAR(500) DEFAULT '' COMMENT '图片URL',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_map_name_region` (`name`, `region`),
  KEY `idx_map_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='比赛地图';

-- 评分类型表（用户可自定义，如：大分图、优势图、一般、劣势图等）
CREATE TABLE IF NOT EXISTS `score_type` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(50) NOT NULL UNIQUE COMMENT '评分类型名称',
  `score_value` INT NOT NULL DEFAULT 0 COMMENT '数值（用于排序，越大越好）',
  `color` VARCHAR(20) DEFAULT '#1890ff' COMMENT '显示颜色',
  `is_high_score` TINYINT(1) DEFAULT 0 COMMENT '是否算大分（1=是，用于组队查询筛选）',
  `sort_order` INT DEFAULT 0 COMMENT '排序',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='评分类型';

-- 分数表（车辆在地图上的得分）
CREATE TABLE IF NOT EXISTS `score` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `car_id` INT NOT NULL COMMENT '车辆ID',
  `map_id` INT NOT NULL COMMENT '地图ID',
  `tier` INT NOT NULL DEFAULT 0 COMMENT '车辆阶数(0-5)',
  `score_type_id` INT NOT NULL COMMENT '评分类型ID',
  `best_lap_time` DECIMAL(8,3) DEFAULT NULL COMMENT '最佳圈速(秒)',
  `best_score` INT DEFAULT NULL COMMENT '实际最高分(录入)',
  `comment` VARCHAR(500) DEFAULT '' COMMENT '备注/评价',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`car_id`) REFERENCES `car`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`map_id`) REFERENCES `map`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`score_type_id`) REFERENCES `score_type`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uk_car_map_tier` (`car_id`, `map_id`, `tier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='地图分数';

-- 赛季表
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

-- 赛季地图表：每张图在每个赛季的基础分调整与新图加分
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

-- 系统参数表
CREATE TABLE IF NOT EXISTS `setting` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `setting_key` VARCHAR(100) NOT NULL UNIQUE COMMENT '参数键',
  `setting_value` VARCHAR(255) NOT NULL DEFAULT '' COMMENT '参数值',
  `description` VARCHAR(255) DEFAULT '' COMMENT '说明',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统参数';

-- 后台管理员表
CREATE TABLE IF NOT EXISTS `admin_user` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE COMMENT '用户名',
  `password_hash` VARCHAR(255) NOT NULL COMMENT '密码哈希(salt:hash, PBKDF2)',
  `token` VARCHAR(100) DEFAULT NULL COMMENT '登录令牌',
  `token_expire_at` DATETIME DEFAULT NULL COMMENT '令牌过期时间',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='后台管理员';

-- 初始数据：评分类型
INSERT INTO `score_type` (`name`, `score_value`, `color`, `is_high_score`, `sort_order`) VALUES
('赛季图', 5, '#053197', 1, 0),
('大分图', 5, '#f5222d', 1, 1),
('优势图', 4, '#fa8c16', 1, 2),
('一般', 3, '#52c41a', 0, 3),
('劣势图', 2, '#999999', 0, 4);

-- 初始数据：组别
INSERT INTO `car_group` (`name`, `description`, `sort_order`) VALUES
('极限组', '顶级性能车辆', 1),
('性能组', '高性能车辆', 2),
('运动组', '运动型车辆', 3);

-- 初始数据：地图
INSERT INTO `map` (`name`) VALUES
('印第安纳波利斯赛车场'),
('芝加哥街道赛'),
('科罗拉多拉力赛'),
('旧金山湾区赛道'),
('迈阿密海岸公路'),
('东京高速公路'),
('阿尔卑斯山道'),
('撒哈拉沙漠拉力赛');

-- 初始系统参数
INSERT INTO `setting` (`setting_key`, `setting_value`, `description`) VALUES
('full_tier', '5', '满阶(0-5):查询阶数无数据时回退展示该阶数据'),
('site_copyright', '© 2026 巅峰极速大分图查询工具', '网站底部版权信息'),
('site_icp', '', '网站备案号(如:沪ICP备xxxxxxxx号,留空不显示)'),
('ban_ocr_enabled', '1', '查询页排位禁图识别开关:1=开启,0=关闭'),
('ocr_max_score', '', '图片识别最高分上限(正整数,超过即视为识别错误;无默认值,请按当前游戏实际配置)')
ON DUPLICATE KEY UPDATE `setting_key` = `setting_key`;

-- 公告/更新记录表:前台悬浮按钮展示,后台可管理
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

-- 示例赛季
INSERT INTO `season` (`name`, `is_active`, `sort_order`) VALUES
('S1 赛季', 1, 1)
ON DUPLICATE KEY UPDATE `name` = `name`;

-- 为示例赛季初始化所有地图
INSERT INTO `season_map` (`season_id`, `map_id`, `is_new_map`, `new_map_bonus`)
SELECT s.id, m.id, 0, 0
FROM `season` s
CROSS JOIN `map` m
WHERE s.is_active = 1
ON DUPLICATE KEY UPDATE `new_map_bonus` = `new_map_bonus`;

-- 访客统计表(按天):Redis 实时计数,后端定时把当日/昨日数据刷入本表
CREATE TABLE IF NOT EXISTS `visitor_stat` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `stat_date` DATE NOT NULL UNIQUE COMMENT '统计日期',
  `pv` BIGINT NOT NULL DEFAULT 0 COMMENT '浏览量(页面访问次数)',
  `uv` BIGINT NOT NULL DEFAULT 0 COMMENT '独立访客数(HyperLogLog 估算)',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='访客统计';
