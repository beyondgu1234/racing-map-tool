#!/usr/bin/env bash
# ============================================================
# 构建后端(Spring Boot jar)与两个前端(Vite/React)
# 用法: sudo bash deploy/build.sh
# 可选环境变量: NPM_REGISTRY(默认阿里云 npmmirror)
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmmirror.com}"

log()  { echo -e "\033[32m[OK]\033[0m $*"; }
fail() { echo -e "\033[31m[错误]\033[0m $*" >&2; exit 1; }

command -v node >/dev/null 2>&1 || fail "未找到 node,请先运行 install_deps.sh"
command -v npm  >/dev/null 2>&1 || fail "未找到 npm"
command -v mvn  >/dev/null 2>&1 || fail "未找到 mvn,请先运行 install_deps.sh"

cd "$PROJECT_ROOT"

echo "== 1/3 构建用户端 (frontend) =="
( cd frontend \
    && npm install --no-audit --no-fund --registry="$NPM_REGISTRY" \
    && npm run build ) || fail "用户端构建失败"

echo "== 2/3 构建管理后台 (frontend-admin) =="
( cd frontend-admin \
    && npm install --no-audit --no-fund --registry="$NPM_REGISTRY" \
    && npm run build ) || fail "管理后台构建失败"

echo "== 3/3 构建后端 (Spring Boot jar) =="
( cd backend \
    && mvn -s "$SCRIPT_DIR/maven-settings-linux.xml" clean package -DskipTests ) \
  || fail "后端构建失败"

JAR="$(ls backend/target/racing-map-tool-*.jar 2>/dev/null | grep -v original | head -1 || true)"
[[ -n "$JAR" ]] || fail "未找到后端构建产物"
log "构建完成: $JAR"
ls -lh "$JAR"
