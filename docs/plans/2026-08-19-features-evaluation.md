# 功能需求评估文档(2026-08-19)

> 范围:数据库全量导出 + 六项新需求的可行性评估、最小改动方案与优化建议。
> 原则:仅评估与规划,本轮不修改业务代码;移动端适配按约定暂不实施。

---

## 〇、数据库导出(已完成)

使用本机 mysqldump(MySQL 8.0.41)对 `racingdb` 全库导出,采用 `--single-transaction --routines --triggers --default-character-set=utf8mb4`,导出时间 2026-08-19 20:34:

| 文件 | 内容 | 大小 |
| --- | --- | --- |
| `sql/racingdb_full_20260819.sql` | 表结构 + 数据 + 存储过程/触发器 | 约 205 KB |
| `sql/racingdb_data_20260819.sql` | 仅数据 | 约 197 KB |

当前数据规模(精确计数):

| 表 | 行数 |
| --- | --- |
| admin_user | 1 |
| car | 154 |
| car_group | 3 |
| map | 158 |
| score | 1627 |
| score_type | 6 |
| season | 2 |
| season_map | 315 |
| setting | 1 |

> 注意:8 月 17 日的旧备份约 81 KB,本次导出约 205 KB,说明近期数据增长明显;建议后续把备份纳入定期任务。

---

## 一、公告展示 + 更新记录展示(悬浮按钮,后台可管理)

### 现状

- 前端无公告/更新记录相关代码,后端无对应表与接口。
- 现有 `setting` 表仅适合 KV 配置(值上限 255 字符),不适合存公告正文。
- 后台已有统一的鉴权拦截器(`AuthInterceptor`):POST/PUT/DELETE 除白名单外必须登录,新写接口自动受保护,无需额外改动。

### 可行性

**可行,改动量中等。** 属于标准「内容表 + 公开读接口 + 后台 CRUD + 前台展示」模式,与现有「赛季/地图」后台页结构一致,可完全复用现有代码风格。

### 最小可行改动

1. SQL(`upgrade.sql` 同步 `init.sql`):新建一张内容表,两种内容共用,减少样板代码:

   ```sql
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
   ```

2. 后端:新增 `ContentItem` 实体 + Mapper + Service + Controller。
   - 公开读接口:`GET /api/contents?type=announcement`(只返回 `is_enabled=1`,按 sort_order/发布时间排序),加入 Redis 缓存(与现有 `settings` 缓存同风格)。
   - 后台写接口:`POST /api/contents`、`PUT /api/contents/{id}`、`DELETE /api/contents/{id}`,自动被 `AuthInterceptor` 保护。
3. 前端用户端(`frontend`):`App.jsx` 右下角加悬浮按钮组(公告/更新记录),点击弹出 Drawer/Modal 展示列表与正文;内容用 React 文本渲染(默认转义,防 XSS)。
4. 前端后台(`frontend-admin`):新增「公告/更新记录」页面(参考 `AdminSeasons`/`AdminScores` 的 Table + Modal 表单风格),菜单加一项。

### 优点 / 缺点 / 负面影响

- 优点:完全复用现有鉴权、缓存、后台页面模式;内容与代码解耦,管理员可自助维护。
- 缺点:新增 1 张表 + 一组 CRUD,后端与后台前端各多一份样板代码。
- 负面影响:公开读接口会进入不限流范围,需配合第 6 项限流;公告内容若用富文本需防 XSS。

### 优化建议

- 用 `type` 单表两用,比建两张几乎相同的表更省维护。
- 正文先只支持纯文本/换行,不引入 Markdown 渲染依赖。
- 增加「启用/停用」与置顶排序,避免删数据;删除可做成软删除(或保留删除并提示不可恢复)。

---

## 二、网站底部版权信息 + 备案号(后台可编辑)

### 现状

- `setting` 表已存在,后台「系统参数」页(`AdminSettings`)是通用 KV 表格:新增 key 后**自动出现且可直接编辑**,后台前端零改动。
- 后端 `GET /api/settings` 已公开、`PUT /api/settings` 已被鉴权保护,`SettingService` 已带缓存且写入自动清缓存。

### 可行性

**高度可行,改动量最小(本轮六项中最小)。**

### 最小可行改动

1. SQL(`upgrade.sql` 同步 `init.sql`)插入两条参数:

   ```sql
   INSERT INTO `setting` (`setting_key`, `setting_value`, `description`) VALUES
   ('site_copyright', '© 2026 巅峰极速大分图查询工具', '网站底部版权信息'),
   ('site_icp', '', '网站备案号(如:沪ICP备xxxxxxxx号,留空不显示)')
   ON DUPLICATE KEY UPDATE `setting_key` = `setting_key`;
   ```

2. 前端用户端(`frontend/src/App.jsx`):底部加 `Footer` 组件,启动时读取 `settingApi.list()`,取 `site_copyright` / `site_icp` 渲染;备案号可链接到 `https://beian.miit.gov.cn`。

### 优点 / 缺点 / 负面影响

- 优点:后端与后台前端**零新增代码**;参数加密级复用现有缓存与鉴权。
- 缺点:前端需一次性读全部 settings(数据量小,可接受)。
- 负面影响:无,纯新增展示;若备案号留空则不显示,不破坏现有页面。

### 优化建议

- 后续可把 `/api/settings` 改成白名单返回(只暴露 `full_tier`、`site_*`、`ban_ocr_enabled`),避免把内部参数全部公开给用户端。

---

## 三、后台增加「查询页 OCR 排位禁图识别」开关

### 现状

- 排位禁图 OCR 接口 `POST /api/scores/ban/ocr` 是公开白名单接口(无需登录),目前无开关。
- 前端 `Home.jsx` 固定渲染「排位禁图识别」卡片,任何访问者都可用(OCR 耗时可达 120 秒,是资源消耗大户)。
- 后台「系统参数」页为通用 KV 表格,新增开关 key 后即可编辑。

### 可行性

**高度可行,改动量小。**

### 最小可行改动

1. SQL 插入参数:

   ```sql
   INSERT INTO `setting` (`setting_key`, `setting_value`, `description`) VALUES
   ('ban_ocr_enabled', '1', '查询页排位禁图识别开关:1=开启,0=关闭')
   ON DUPLICATE KEY UPDATE `setting_key` = `setting_key`;
   ```

2. 后端(`ScoreService.analyzeBanOcr` 入口或 `ScoreController`):读取该参数,为 `0` 时返回业务错误(如 403 + `{"message":"排位禁图识别已关闭"}`),不进入 OCR 处理。
3. 前端 `Home.jsx`:启动时已读取 settings,拿到 `ban_ocr_enabled=0` 时隐藏该卡片(或显示「已由管理员关闭」提示),避免用户点了白等。

### 优点 / 缺点 / 负面影响

- 优点:开关即时生效(设置写入会清缓存);关闭后不再消耗 OCR 资源,直接缓解第 6 项中的主要 DoS 面之一。
- 缺点:无。
- 负面影响:关闭后查询页少一个功能,需要管理员明确知道该开关存在(参数说明写清楚)。

### 优化建议

- 前端隐藏卡片的同时,后端仍保留拦截,防止绕过前端直接调接口。
- 开关与限流配合:即使开启,OCR 接口也应限频(见第 6 项)。

---

## 四、没有录入大分图的车不展示在查询页

### 现状与数据影响

- 查询页车辆列表与组队下拉共用 `GET /api/cars`(`carApi.list()`),目前返回全部 154 辆车。
- 当前数据:**41 辆有评分(且全部有大分图记录),113 辆没有任何评分**。若按「有大分图」过滤,查询页将只显示 41 辆,隐藏 73% 的车辆。
- 管理后台「车辆管理」也用 `carApi.list()`,与查询页是同一个接口。

### 可行性

**可行,改动量小;但必须注意不要误伤后台车辆管理。**

### 最小可行改动(推荐:加查询参数,默认行为不变)

1. `CarMapper.findAll` 增加可选条件:`AND EXISTS (SELECT 1 FROM score s JOIN score_type st ON s.score_type_id=st.id WHERE s.car_id=c.id AND st.is_high_score=1)`。
2. `CarController` / `CarService` 增加可选参数 `onlyWithHighScore`(默认 false)。
3. 前端查询页 `carApi.list({ params: { onlyWithHighScore: 1 } })`;后台 `AdminCars` 不带参数,继续显示全部车辆。

### 优点 / 缺点 / 负面影响

- 优点:SQL 单点改动,查询页与组队下拉同步生效;后台仍能维护未录入车辆。
- 缺点:当前数据下查询页车辆大幅减少(154 → 41),这是预期的业务行为变化,但需要用户确认符合预期。
- 负面影响:若未来「有大分图」但该车某阶没数据,仍会显示(现有回退满阶逻辑);若管理员希望临时看全部车,需新增开关。

### 优化建议

- 同样做成 setting 开关(`show_cars_with_high_score_only`),避免硬编码,可随时回退。
- 车辆详情页 `GET /api/cars/{id}` 与搜索接口保持不变,直接链接仍可访问被隐藏车辆。

---

## 五、网页尺寸适配手机浏览器

### 现状评估(结论:不是「大改」,但涉及多文件,本轮建议先不动)

已有基础:

- `index.html` 已带 `viewport` meta。
- 页面大量使用 antd 响应式 `Col`(xs/sm/md/lg),车辆卡片、交集卡片在窄屏会自动换列。
- `Sider` 已设 `breakpoint="lg"`。

主要问题:

1. `Sider` 折叠后默认 `collapsedWidth=80`,手机上仍占 80px 侧栏;需 `collapsedWidth={0}` + 抽屉式交互。
2. 多处固定像素宽度:车辆下拉 280px、搜索框 200/170px、组别 150px、Header 长标题等,窄屏会溢出。
3. `Table` 未配 `scroll={{ x }}`,手机横向溢出。
4. `Content` 固定 `margin: 24`、卡片内边距固定,小屏留白过大。
5. 管理后台同样存在上述问题(且菜单更多)。

**结论:** 不需要重构架构(React + AntD 本身支持响应式),但需要跨 `App.jsx`、`Home.jsx`、`CarDetail`、`MapDetail`(以及可选后台)多个文件调整样式与交互,**工作量中等**。按用户约定「如果需要大改就先不动」,本轮不实施,建议拆成独立小任务。若后续要做,首期最小范围:

- `App.jsx`:移动端 Sider 隐藏/抽屉化;
- `Home.jsx`:输入控件宽度改 `minWidth + width:100%`、Table 加横向滚动;
- 底部悬浮按钮、Footer 增加移动端安全区(`env(safe-area-inset-bottom)`)。

---

## 六、安全防护与查询接口限流

### 现状安全审计

| 检查项 | 现状 | 风险 |
| --- | --- | --- |
| 查询接口限流 | 无任何限流 | 高:公开接口可被脚本高频刷 |
| OCR 接口保护 | `POST /api/scores/ban/ocr` 公开且单次可达 120 秒 | 高:最容易被用来打满 CPU/内存 |
| 组队查询 | `POST /api/scores/team` 公开,无频率限制 | 中 |
| 登录爆破 | 无失败次数限制,默认账号 admin/admin123 | 高:可暴力尝试 |
| CORS | `allowAllOrigins("*")` + credentials | 中:任何站点可跨域调用 |
| 安全响应头 | 未设置(X-Content-Type-Options 等) | 低 |
| 上传大小 | multipart 已限 20MB/100MB | 低 |
| 异常处理 | 无全局异常处理器,未捕获异常走默认错误页 | 低-中 |
| 敏感信息 | 日志不打印 token;配置含数据库密码(本地) | 低 |

### 可行性

**可行,改动量中等,且无需新增依赖**(项目已有 Redis/Redisson,可用 Redis 计数实现限流)。

### 最小可行改动

1. 新增 `RateLimitInterceptor`(或 `OncePerRequestFilter`):
   - 按客户端 IP + 接口分组计数(Redis `INCR` + 过期时间,或用 Lua 保证原子性);
   - 分组建议(可配置,写入 `application.yml`):
     - 普通读接口(如 `/api/cars`、`/api/maps`):较宽,如 60 次/分钟/IP;
     - 组队查询 `/api/scores/team`:收紧,如 20 次/分钟/IP;
     - OCR `/api/scores/ban/ocr`:最紧,如 5 次/分钟/IP(单次极贵);
     - 登录 `/api/auth/login`:失败计数 + 锁定(如连续 5 次失败锁 15 分钟)。
   - 超限返回 `HTTP 429` + `{"message":"请求过于频繁,请稍后再试"}`。
2. `WebConfig` 注册拦截器(注意顺序:限流应在 `AuthInterceptor` 之前或共存,且排除静态资源)。
3. 前端两个应用(`frontend`、`frontend-admin`)的 axios 拦截器统一处理 429:弹出友好提示并(对查询类)做本地防抖/禁用按钮。
4. 顺带小改(可选,建议同批):
   - `CorsConfig` 白名单收敛(只允许实际部署域名);
   - 登录失败计数(Redis 或内存),防暴力破解;
   - 增加安全响应头(`X-Content-Type-Options: nosniff` 等);
   - 新增全局异常处理器,统一 JSON 错误格式,避免泄漏内部异常文本。

### 优点 / 缺点 / 负面影响

- 优点:Redis 已存在,无新依赖;限流参数可配置,可按接口精细调整;429 + 前端提示体验可控。
- 缺点:需要处理 NAT 下同 IP 多用户误伤(校园/公司网),阈值需根据实际访问量校准;Redis 不可用时需降级(放行或本地内存限流)。
- 负面影响:若阈值过低,正常用户组队查询可能被误拦;OCR 接口限流过紧会影响多人同时使用。

### 优化建议

- 生产环境建议在 Nginx 层再加一层限流(IP + 连接数),后端限流作为兜底。
- 限流 key 可加 User-Agent/会话维度,减少 NAT 误伤;但防绕过需要综合判断,不过度设计。
- 对公开读接口可考虑合并请求(如查询页一次拉全量数据已做),减少调用次数。

---

## 七、优化建议汇总

1. 所有新配置统一走 `setting` 表,后台「系统参数」页自动可编辑,后台前端零改动。
2. 新公开接口统一纳入限流规划;OCR 相关接口无论是否加开关都应限频。
3. 公告/更新记录正文只用纯文本渲染,不引入富文本/Markdown 依赖。
4. `/api/settings` 后续改为白名单返回,避免内部参数全量暴露给用户端。
5. 数据库备份纳入定时任务,保留最近 N 份,并记录备份时间戳。
6. 前端所有写操作已有鉴权;新增接口只需放在 `/api/**` 下即自动受保护,不要单独放行。

---

## 八、建议实施顺序与验证

| 顺序 | 事项 | 改动量 | 验证方式 |
| --- | --- | --- | --- |
| 1 | 第 2 项:底部版权/备案 | 小 | 前端 build + 页面肉眼验证 |
| 2 | 第 3 项:OCR 开关 | 小 | 后端编译 + 接口开关验证 + 前端 build |
| 3 | 第 4 项:大分图车辆过滤 | 小-中 | SQL 结果核对 + 前后台列表对比 |
| 4 | 第 1 项:公告/更新记录 | 中 | 后台 CRUD + 前台悬浮展示 + build |
| 5 | 第 6 项:限流与安全加固 | 中 | 压测脚本验证 429 + 前端提示 |
| 6 | 第 5 项:移动端适配 | 中(独立任务) | 手机浏览器/DevTools 窄屏回归 |

每项改动完成后按 AGENTS.md 要求执行最小相关检查(后端 `mvn compile` / 相关测试,前端 `npm run build` 或类型检查),不默认跑全量测试。

---

## 九、风险与假设

- 第 4 项按「有大分图(score_type.is_high_score=1)记录」定义;当前数据下等价于「有任意评分」,如业务上要求「有评分即可见」需调整 SQL。
- 第 6 项限流阈值需要上线后按真实访问量调整;初始采用保守-宽松区间,避免误伤。
- 本评估不包含任何代码修改;文档仅作实施依据,具体实现前如需细化可再出实施方案。
