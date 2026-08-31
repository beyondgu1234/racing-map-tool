# 巅峰极速 · 大分图组队查询工具 升级计划

> **目标:** 在现有 Spring Boot + React 应用上,实现支持 1-4 人组队、0-5 阶车辆的大分图统计工具,包含最高分(圈速)展示、赛季地图分数调整、后台维护与数据导入。

**架构:** 在既有 `score` 表上扩展「阶数/圈速/实际分」,新增 `season`(赛季)、`season_map`(赛季地图调整)、`setting`(圈速换算参数)三张表;后端提供按"车辆+阶数"查询、组队交集/禁用建议、批量导入接口;前端改造首页为"个人大分图合集 + 组队交集"双区,新增赛季/赛季地图/导入/参数后台页。

**技术栈:** Spring Boot 3.2 + MyBatis + MySQL 8(既有);React 18 + Ant Design 5 + Vite(既有)。

---

## 一、业务规则(设计假设)

1. **阶数:** 0-5 阶,`score` 唯一键由 (car_id, map_id) 改为 (car_id, map_id, tier)。
2. **大分图:** 评分类型中 `is_high_score=1`(默认"大分图 5 分 / 优势图 4 分")即视为该车该阶的大分图;组队交集取所有成员均为大分图的地图。
3. **最高分(按需求调整):** 不根据圈速计算分数。后台按"车辆 + 满阶(默认 5 阶)"录入各图的实际分数(best_score);查询/展示某阶数时,该阶有数据就展示该阶数据,该阶没有数据则回退展示满阶数据(标注"满阶参考")。圈速(best_lap_time)仅作可选展示信息,不参与计算。赛季地图表仅维护"是否新图 / 新图加分",作为赛季信息标签展示,不参与分数计算(已移除"基础分"概念)。
4. **禁用建议:** 组队查询时,统计所有成员对每张图的评分类型;所有成员都未将其标为大分/优势图(评分值 ≤ 3)的地图列入"建议禁用",按全队平均评分升序排列。
5. **赛季:** 同时只有一个"当前赛季",后台可切换;赛季地图表维护每张图是否新图与新图加分。

## 二、数据库变更(sql/upgrade.sql,同步更新 sql/init.sql)

- `map` 增加 `base_score INT DEFAULT 1000`、`reference_time DECIMAL(8,3) NULL`。
- `score` 增加 `tier INT NOT NULL DEFAULT 0`、`best_lap_time DECIMAL(8,3) NULL`、`best_score INT NULL`(实际分数,人工录入),唯一键改为 (car_id, map_id, tier)。
- 新表 `season`(id/name/start_date/end_date/is_active/sort_order)、`season_map`(season_id/map_id/is_new_map/new_map_bonus,唯一 (season_id, map_id))、`setting`(setting_key/setting_value/description)。
- 初始设置:`full_tier=5`(满阶,即回退展示用的阶数)。

## 三、后端接口

| 接口 | 说明 |
| --- | --- |
| GET /api/seasons、POST/PUT/DELETE、POST /api/seasons/{id}/activate | 赛季 CRUD 与切换当前赛季 |
| GET /api/season-maps?seasonId=、POST /api/season-maps/batch | 按赛季维护每张图的调整/新图加分 |
| GET /api/settings、PUT /api/settings | 圈速换算参数 |
| GET /api/scores/car/{carId}?tier= | 车辆+阶数的大分图合集(该阶无数据自动回退满阶) |
| POST /api/scores/team | 1-4 人 {carId,tier} 列表 → 共同大分图交集 + 建议禁用 + 各成员合集(同样按阶回退满阶) |
| POST /api/import | 按类型批量导入 cars/maps/scores/season-maps,返回成功数与失败行 |

## 四、前端页面

- 首页:顶部"我的大分图合集"(选组别/车辆/阶数);中部"组队大分图交集"(1-4 人,每人选车+阶数,展示共同大分图、每成员最高分/圈速、建议禁用列表);侧栏赛季提示。
- 车辆详情:按阶数切换展示大分图与最高分。
- 后台:组别/车辆/地图(加基础分与参考圈速)/评分类型(既有,小改)/分数管理(加阶数、圈速、实际分);新增赛季管理、赛季地图维护、系统参数、数据导入(CSV/JSON + 模板下载)。

## 五、验证

- 后端:`mvn -q -DskipTests compile` 编译通过。
- 前端:`npm run build` 构建通过。
- 数据库:对 racingdb 执行 upgrade.sql 成功;用种子脚本灌入示例数据后接口可用。

## 六、任务清单

1. 编写 SQL 升级脚本并同步 init.sql
2. 后端实体 + Mapper + Service + Controller(Season / SeasonMap / Setting / Import / Score 扩展)
3. 前端 API 层扩展
4. 首页改造(个人合集 + 组队交集 + 禁用建议)
5. 后台新页面(赛季 / 赛季地图 / 导入 / 设置)与既有页面扩展
6. 编译构建验证与修复
7. 交付说明文档
