# Alibaba Cloud Linux 3.2104 部署说明

本项目包含 Java 后端(Spring Boot)、两个 Vite/React 前端、MySQL/Redis,以及可选的
PaddleOCR 识别服务。以下脚本面向 **Alibaba Cloud Linux 3.2104(x86_64,dnf 包管理)**,
会自动下载并安装全部依赖。

## 一、上传项目

任选一种方式把整个项目目录上传到服务器(无需包含 `.git`、`node_modules`、`target`、`dist`,
脚本会忽略它们):

```bash
# 方式 1:scp
scp -r F:/racing-map-tool root@<服务器IP>:/opt/racing-map-tool-src

# 方式 2:rsync(推荐,断点续传)
rsync -av --exclude .git --exclude node_modules --exclude target --exclude dist \
  F:/racing-map-tool/ root@<服务器IP>:/opt/racing-map-tool-src/
```

> 若从 Windows 上传后执行脚本报 `$'\r': command not found`,先转换换行符:
> `sed -i 's/\r$//' deploy.sh deploy/*.sh`

## 二、一键部署

```bash
cd /opt/racing-map-tool-src
sudo bash deploy.sh          # 默认部署到 /opt/racing-map-tool
```

可选参数:

| 参数 | 说明 |
| --- | --- |
| `--seed` | 导入示例数据 `sql/seed.sql` |
| `--no-ocr` | 跳过 PaddleOCR(体积数百 MB,后端回退 Tesseract) |
| `--in-place` | 不拷贝到 /opt,当前目录即部署目录 |
| `--app-dir <目录>` | 自定义部署目录(默认 `/opt/racing-map-tool`) |
| `--skip-build` | 跳过构建,只重新部署服务 |
| `--skip-db` | 跳过数据库初始化 |
| `--update` | 先执行 `dnf update` |
| `--db-password <pw>` | 指定数据库业务账号密码(默认自动生成) |
| `--root-password <pw>` | MySQL/MariaDB root 密码(如已设置) |

脚本会自动完成:安装 JDK 17 / Maven / Node 18+ / MySQL 8(或 MariaDB) / Redis /
Python 3.8+ / PaddleOCR,构建前后端,创建 `racingdb` 数据库与专用账号,注册并启动
`racing-backend`、`racing-ocr` 两个 systemd 服务。

## 三、访问与账号

- 用户端 / API:`http://<服务器IP>:8080`
- 管理后台:`http://<服务器IP>:8080/admin`
- 默认管理员:`admin / admin123`(**登录后请立即在「系统参数 → 修改管理员密码」中修改**)
- 数据库凭据:保存在 `/opt/racing-map-tool/deploy/racing.env`(权限 600)

注意:阿里云 ECS 还需在**安全组**中放行 TCP 8080 端口,否则外网无法访问。

## 四、各脚本说明

| 文件 | 作用 |
| --- | --- |
| `deploy.sh` | 一键部署入口(拷贝 → 装依赖 → 构建 → 建库 → 启动服务) |
| `deploy/install_deps.sh` | 安装系统级依赖与 PaddleOCR/Tesseract |
| `deploy/build.sh` | 构建后端 jar 与两个前端 dist |
| `deploy/init_db.sh` | 建库、建账号、执行 init/upgrade/seed SQL |
| `deploy/maven-settings-linux.xml` | 阿里云 Maven 镜像配置 |
| `deploy/systemd/*.service.tpl` | systemd 服务模板 |

## 五、日常运维

```bash
# 日志
journalctl -u racing-backend -f
journalctl -u racing-ocr -f

# 重启 / 停止
systemctl restart racing-backend
systemctl stop racing-backend

# 查看部署状态
systemctl status racing-backend racing-ocr

# 更新代码后重新部署(增量:自动装新依赖、重新构建、数据库已有表时执行 upgrade.sql)
cd /opt/racing-map-tool-src
sudo bash deploy.sh
```

## 六、卸载

```bash
systemctl disable --now racing-backend racing-ocr
rm -f /etc/systemd/system/racing-backend.service /etc/systemd/system/racing-ocr.service
systemctl daemon-reload
# 删除部署目录(可选)
# rm -rf /opt/racing-map-tool
# 删除数据库(可选):mysql -uroot -e "DROP DATABASE racingdb; DROP USER 'racing'@'localhost'; DROP USER 'racing'@'127.0.0.1';"
```

## 七、常见问题

1. **PaddleOCR 安装失败/太慢**
   国内环境脚本默认使用清华 PyPI 镜像(`PIP_INDEX_URL` 可覆盖)。仍失败时可用
   `--no-ocr` 跳过,后端会自动回退 Tesseract(仓库自带 `backend/tessdata` 中文训练数据)。

2. **8080 端口无法访问**
   检查安全组是否放行 8080,以及 `systemctl status racing-backend` 是否正常运行;
   服务器本机 `curl http://127.0.0.1:8080/` 可先自测。

3. **后端启动失败**
   执行 `journalctl -u racing-backend -n 80 --no-pager` 查看日志,重点检查数据库连接
   与 `deploy/racing.env` 中的密码是否与 MySQL 实际一致。

4. **Node 版本不足**
   dnf 源没有 Node 18 时会自动从 npmmirror 下载 Node 20 LTS 到 `/usr/local`。

5. **数据库类型**
   默认优先安装 MySQL 8(Anolis/阿里云源);若源中不可用则自动改装 MariaDB,
   后端连接串与业务代码兼容两者。

## 八、OCR 性能调优(CPU / GPU 自动切换)

OCR 服务已内置 CPU 优化:默认开启 MKLDNN、自动使用全部逻辑核、fast 模式大图缩小到
长边 2000px 内(**accuracy 模式默认不缩放,优先保精度**)、低置信度结果自动增强重试、
模型按需加载。可在 systemd 的 `racing-ocr.service` 中加 `Environment=` 覆盖:

```ini
Environment=OPENBLAS_NUM_THREADS=2
Environment=PADDLE_CPU_THREADS=4
# 如需加速 accuracy 模式(会小幅降低小字识别率)再取消下一行注释:
# Environment=PADDLE_MAX_SIDE_ACC=2000
Environment=PADDLE_MAX_SIDE_FAST=1200
```

- **Redis 识别结果缓存**:后端会把相同图片的 OCR 识别结果缓存到 Redis(键
  `racingmap:ocr:*`,TTL 24 小时),重复上传/粘贴同一截图秒回,不再重复识别;
  Redis 不可用时自动降级为不缓存,不影响功能。

- **GPU 自动加速**:服务器有 NVIDIA GPU 时,`install_deps.sh` 会自动安装 GPU 版
  PaddlePaddle(官方 CUDA 12.6 源),OCR 服务启动时自动检测(`device=gpu` 输出在
  启动日志中),未检测到或初始化失败自动回退 CPU,无需改配置。
  - 强制指定设备:`Environment=PADDLE_DEVICE=gpu`(或 `cpu`)
  - CUDA 版本不同时,用 `PADDLE_GPU_INDEX` 指向对应官方源,如
    `https://www.paddlepaddle.org.cn/packages/stable/cu118/`
  - 不需要 GPU 版时部署加 `--no-gpu`
- 进一步加速:在 OCR venv 中 `pip install onnxruntime`,并在服务环境变量加
  `PADDLE_USE_ONNX=1`(失败会自动回退 Paddle 原生推理;检测到 GPU 时自动忽略,走 GPU 推理)。
- 低清晰度截图:识别接口支持 `?enhance=1` 强制增强(前端上传压缩对超大截图也有效)。
- 查看每次识别耗时:`journalctl -u racing-ocr -f`,日志会输出
  `mode=... lines=... elapsed=...`。
- 服务重启后首次请求会加载模型(按需加载,约几秒),之后常驻内存。
