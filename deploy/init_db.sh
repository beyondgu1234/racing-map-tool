#!/usr/bin/env bash
# ============================================================
# 初始化数据库:建库、建业务账号、执行 init.sql / upgrade.sql
# 用法: sudo bash deploy/init_db.sh [--seed] [--db-password xxx]
#                                [--root-password xxx] [--upgrade]
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

DB_NAME="racingdb"
DB_USER="racing"
DB_PASSWORD=""
MYSQL_ROOT_PASSWORD=""
SEED=0
UPGRADE=0
ENV_FILE="$SCRIPT_DIR/racing.env"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --db-name) DB_NAME="$2"; shift 2 ;;
    --db-user) DB_USER="$2"; shift 2 ;;
    --db-password) DB_PASSWORD="$2"; shift 2 ;;
    --root-password) MYSQL_ROOT_PASSWORD="$2"; shift 2 ;;
    --seed) SEED=1; shift ;;
    --upgrade) UPGRADE=1; shift ;;
    -h|--help)
      echo "用法: sudo bash deploy/init_db.sh [--seed] [--db-password xxx] [--root-password xxx] [--upgrade]"
      exit 0 ;;
    *) echo "未知参数: $1" >&2; exit 1 ;;
  esac
done

# 复用已有部署配置中的密码
if [[ -f "$ENV_FILE" && -z "$DB_PASSWORD" ]]; then
  DB_PASSWORD="$(grep -E '^DB_PASSWORD=' "$ENV_FILE" | head -1 | cut -d= -f2-)"
fi
[[ -z "$DB_PASSWORD" ]] && DB_PASSWORD="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 20)"

command -v mysql >/dev/null 2>&1 || { echo "未找到 mysql 客户端,请先运行 install_deps.sh" >&2; exit 1; }

ROOT_ARGS=(-uroot)
[[ -n "$MYSQL_ROOT_PASSWORD" ]] && ROOT_ARGS=(-uroot -p"$MYSQL_ROOT_PASSWORD")

echo "等待 MySQL/MariaDB 就绪 ..."
READY=0
for i in $(seq 1 30); do
  if mysqladmin "${ROOT_ARGS[@]}" ping >/dev/null 2>&1; then READY=1; break; fi
  sleep 2
done
[[ "$READY" == 1 ]] || { echo "数据库未就绪,请检查 mysqld/mariadb 服务" >&2; exit 1; }

MYSQL_ROOT=(mysql "${ROOT_ARGS[@]}")

echo "创建数据库 $DB_NAME ..."
"${MYSQL_ROOT[@]}" -e "CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

echo "创建/更新数据库账号 $DB_USER ..."
"${MYSQL_ROOT[@]}" -e "
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
CREATE USER IF NOT EXISTS '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASSWORD';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
ALTER USER '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'127.0.0.1';
FLUSH PRIVILEGES;"

HAS_TABLES="$("${MYSQL_ROOT[@]}" -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DB_NAME';" 2>/dev/null || echo 0)"
if [[ "${HAS_TABLES:-0}" -gt 0 && "$UPGRADE" == 0 ]]; then
  echo "检测到已有数据表,执行升级脚本 sql/upgrade.sql"
  "${MYSQL_ROOT[@]}" "$DB_NAME" < "$PROJECT_ROOT/sql/upgrade.sql" \
    || { echo "upgrade.sql 执行失败" >&2; exit 1; }
else
  echo "初始化表结构 sql/init.sql"
  "${MYSQL_ROOT[@]}" "$DB_NAME" < "$PROJECT_ROOT/sql/init.sql" \
    || { echo "init.sql 执行失败" >&2; exit 1; }
  if [[ "$UPGRADE" == 1 && -f "$PROJECT_ROOT/sql/upgrade.sql" ]]; then
    echo "执行升级脚本 sql/upgrade.sql"
    "${MYSQL_ROOT[@]}" "$DB_NAME" < "$PROJECT_ROOT/sql/upgrade.sql" \
      || { echo "upgrade.sql 执行失败" >&2; exit 1; }
  fi
fi

if [[ "$SEED" == 1 ]]; then
  echo "导入示例数据 sql/seed.sql"
  "${MYSQL_ROOT[@]}" "$DB_NAME" < "$PROJECT_ROOT/sql/seed.sql" \
    || { echo "seed.sql 执行失败" >&2; exit 1; }
fi

echo "验证业务账号连接 ..."
mysql -u"$DB_USER" -p"$DB_PASSWORD" -h127.0.0.1 "$DB_NAME" -e "SELECT 1;" >/dev/null 2>&1 \
  || { echo "业务账号连接失败" >&2; exit 1; }

umask 077
cat > "$ENV_FILE" <<EOF
# racing-map-tool 部署配置(由 init_db.sh 自动生成,勿提交到仓库)
DB_NAME=$DB_NAME
DB_USER=$DB_USER
DB_PASSWORD=$DB_PASSWORD
SPRING_DATASOURCE_URL=jdbc:mysql://127.0.0.1:3306/${DB_NAME}?useUnicode=true&characterEncoding=utf-8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true
SPRING_DATASOURCE_USERNAME=$DB_USER
SPRING_DATASOURCE_PASSWORD=$DB_PASSWORD
SPRING_DATA_REDIS_HOST=127.0.0.1
SPRING_DATA_REDIS_PORT=6379
EOF
chmod 600 "$ENV_FILE"

echo ""
echo "=========================================================="
echo "  数据库初始化完成"
echo "  数据库: $DB_NAME / 用户: $DB_USER"
echo "  配置已写入: $ENV_FILE(权限 600)"
echo "=========================================================="
