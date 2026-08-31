#!/usr/bin/env bash
# ============================================================
# 巅峰极速 大分图查询工具 - Alibaba Cloud Linux 3 一键部署脚本
#
# 用法(在项目根目录,root 权限):
#   sudo bash deploy.sh                        # 一键:装依赖 + 构建 + 初始化数据库 + 启动服务
#   sudo bash deploy.sh --seed                 # 同时导入示例数据
#   sudo bash deploy.sh --no-ocr               # 跳过 PaddleOCR(体积大,约数百 MB)
#   sudo bash deploy.sh --no-gpu               # 有 NVIDIA GPU 也不用 GPU 版 Paddle
#   sudo bash deploy.sh --in-place             # 当前目录即部署目录,不拷贝到 /opt
#   sudo bash deploy.sh --app-dir /srv/racing  # 自定义部署目录
#   sudo bash deploy.sh --skip-build           # 跳过构建,仅重新部署
#   sudo bash deploy.sh --skip-db              # 跳过数据库初始化
#
# 详细说明见 deploy/README.md
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$SCRIPT_DIR"
HELPER_DIR="$PROJECT_ROOT/deploy"

APP_DIR="${APP_DIR:-/opt/racing-map-tool}"
IN_PLACE=0
SEED=0
NO_OCR=0
NO_GPU=0
SKIP_BUILD=0
SKIP_DB=0
UPDATE=0
DB_PASSWORD=""
MYSQL_ROOT_PASSWORD=""

usage() {
  cat <<'EOF'
用法: sudo bash deploy.sh [选项]

选项:
  --app-dir <目录>     部署目录(默认 /opt/racing-map-tool)
  --in-place           当前目录即部署目录(不拷贝到 /opt)
  --seed               导入示例数据(sql/seed.sql)
  --no-ocr             跳过 PaddleOCR 安装(数百 MB)
  --no-gpu             检测到 NVIDIA GPU 时也不用 GPU 版 Paddle(默认自动使用)
  --skip-build         跳过构建(使用已有产物)
  --skip-db            跳过数据库初始化(仅重新部署服务)
  --update             先执行 dnf update
  --db-password <pw>   指定数据库业务账号密码
  --root-password <pw> MySQL/MariaDB root 密码(如已设置)
  -h, --help           显示帮助
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --app-dir) APP_DIR="$2"; shift 2 ;;
    --in-place) IN_PLACE=1; shift ;;
    --seed) SEED=1; shift ;;
    --no-ocr) NO_OCR=1; shift ;;
    --no-gpu) NO_GPU=1; shift ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    --skip-db) SKIP_DB=1; shift ;;
    --update) UPDATE=1; shift ;;
    --db-password) DB_PASSWORD="$2"; shift 2 ;;
    --root-password) MYSQL_ROOT_PASSWORD="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "未知参数: $1" >&2; usage; exit 1 ;;
  esac
done

[[ "$EUID" -eq 0 ]] || { echo "请以 root 运行: sudo bash deploy.sh" >&2; exit 1; }

log()  { echo -e "\033[32m[OK]\033[0m $*"; }
warn() { echo -e "\033[33m[警告]\033[0m $*"; }
fail() { echo -e "\033[31m[错误]\033[0m $*" >&2; exit 1; }

# ---------- 1. 拷贝项目到部署目录 ----------
if [[ "$IN_PLACE" == 1 ]]; then
  APP_DIR="$PROJECT_ROOT"
elif [[ "$PROJECT_ROOT" != "$APP_DIR" ]]; then
  mkdir -p "$APP_DIR"
  APP_DIR="$(cd "$APP_DIR" && pwd)"
  echo "[1/5] 拷贝项目文件到 $APP_DIR ..."
  tar --exclude='.git' --exclude='node_modules' --exclude='target' --exclude='dist' \
      --exclude='.venv' --exclude='deploy/racing.env' \
      -C "$PROJECT_ROOT" -cf - . | tar -C "$APP_DIR" -xf -
  PROJECT_ROOT="$APP_DIR"
  HELPER_DIR="$APP_DIR/deploy"
else
  APP_DIR="$(cd "$APP_DIR" && pwd)"
fi
chmod +x "$HELPER_DIR"/*.sh 2>/dev/null || true
cd "$PROJECT_ROOT"

# ---------- 2. 安装依赖 ----------
INSTALL_ARGS=()
[[ "$NO_OCR" == 1 ]] && INSTALL_ARGS+=(--no-ocr)
[[ "$NO_GPU" == 1 ]] && INSTALL_ARGS+=(--no-gpu)
[[ "$UPDATE" == 1 ]] && INSTALL_ARGS+=(--update)
echo "[2/5] 安装系统依赖与 OCR 组件 ..."
"$HELPER_DIR/install_deps.sh" "${INSTALL_ARGS[@]}"

# ---------- 3. 构建 ----------
if [[ "$SKIP_BUILD" == 0 ]]; then
  echo "[3/5] 构建后端与前端 ..."
  "$HELPER_DIR/build.sh"
else
  warn "跳过构建(--skip-build)"
fi

# ---------- 4. 初始化数据库 ----------
if [[ "$SKIP_DB" == 0 ]]; then
  echo "[4/5] 初始化数据库 ..."
  DB_ARGS=()
  [[ -n "$DB_PASSWORD" ]] && DB_ARGS+=(--db-password "$DB_PASSWORD")
  [[ -n "$MYSQL_ROOT_PASSWORD" ]] && DB_ARGS+=(--root-password "$MYSQL_ROOT_PASSWORD")
  [[ "$SEED" == 1 ]] && DB_ARGS+=(--seed)
  "$HELPER_DIR/init_db.sh" "${DB_ARGS[@]}"
else
  warn "跳过数据库初始化(--skip-db)"
fi

# 确保部署配置存在(服务启动需要)
if [[ ! -f "$HELPER_DIR/racing.env" ]]; then
  [[ -n "$DB_PASSWORD" ]] || DB_PASSWORD="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 20)"
  umask 077
  cat > "$HELPER_DIR/racing.env" <<EOF
DB_NAME=racingdb
DB_USER=racing
DB_PASSWORD=$DB_PASSWORD
SPRING_DATASOURCE_URL=jdbc:mysql://127.0.0.1:3306/racingdb?useUnicode=true&characterEncoding=utf-8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true
SPRING_DATASOURCE_USERNAME=racing
SPRING_DATASOURCE_PASSWORD=$DB_PASSWORD
SPRING_DATA_REDIS_HOST=127.0.0.1
SPRING_DATA_REDIS_PORT=6379
EOF
  chmod 600 "$HELPER_DIR/racing.env"
  warn "已生成默认部署配置,但数据库尚未初始化(--skip-db),后端可能无法连接数据库"
fi
chmod 600 "$HELPER_DIR/racing.env"

# ---------- 5. 运行用户 + systemd 服务 ----------
if ! id racing >/dev/null 2>&1; then
  useradd -r -s /sbin/nologin -M -d "$APP_DIR" racing
fi
chown -R racing:racing "$PROJECT_ROOT"

sed -e "s|__APP_DIR__|$APP_DIR|g" "$HELPER_DIR/systemd/racing-backend.service.tpl" \
  > /etc/systemd/system/racing-backend.service
sed -e "s|__APP_DIR__|$APP_DIR|g" "$HELPER_DIR/systemd/racing-ocr.service.tpl" \
  > /etc/systemd/system/racing-ocr.service
systemctl daemon-reload

if [[ "$NO_OCR" == 0 && -x "$APP_DIR/ocr-service/.venv/bin/python" ]]; then
  systemctl enable --now racing-ocr >/dev/null 2>&1 \
    || warn "OCR 服务启动失败,查看: journalctl -u racing-ocr -n 50"
else
  systemctl disable racing-ocr >/dev/null 2>&1 || true
  rm -f /etc/systemd/system/racing-ocr.service
  systemctl daemon-reload
  warn "未安装 PaddleOCR,跳过 OCR 服务(后端自动回退 Tesseract)"
fi

systemctl enable --now racing-backend >/dev/null 2>&1 \
  || fail "后端服务启动失败,查看: journalctl -u racing-backend -n 50"

# 健康检查
echo "等待后端就绪 (http://127.0.0.1:8080) ..."
OK=0
for i in $(seq 1 45); do
  code="$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/ 2>/dev/null || true)"
  if [[ "$code" == "200" || "$code" == "302" ]]; then OK=1; break; fi
  sleep 2
done
if [[ "$OK" == 0 ]]; then
  fail "后端健康检查失败,请查看日志: journalctl -u racing-backend -n 80 --no-pager"
fi

DB_NAME="$(grep -E '^DB_NAME=' "$HELPER_DIR/racing.env" 2>/dev/null | head -1 | cut -d= -f2- || true)"
DB_NAME="${DB_NAME:-racingdb}"
DB_USER="$(grep -E '^DB_USER=' "$HELPER_DIR/racing.env" 2>/dev/null | head -1 | cut -d= -f2- || true)"
DB_USER="${DB_USER:-racing}"
IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
if systemctl is-enabled racing-ocr >/dev/null 2>&1; then
  OCR_TEXT="PaddleOCR(5001) + Tesseract 回退"
else
  OCR_TEXT="未安装 PaddleOCR(Tesseract 回退)"
fi

echo ""
echo "=========================================================="
echo "  部署完成!"
echo ""
echo "  用户端 / API : http://${IP:-<服务器IP>}:8080"
echo "  管理后台     : http://${IP:-<服务器IP>}:8080/admin"
echo "  默认账号     : admin / admin123 (登录后请立即修改密码)"
echo ""
echo "  数据目录     : $APP_DIR"
echo "  数据库       : $DB_NAME (账号 $DB_USER,凭据见 $HELPER_DIR/racing.env)"
echo "  OCR          : $OCR_TEXT"
echo ""
echo "  常用命令:"
echo "    查看后端日志 : journalctl -u racing-backend -f"
echo "    查看 OCR 日志 : journalctl -u racing-ocr -f"
echo "    重启后端      : systemctl restart racing-backend"
echo "=========================================================="
