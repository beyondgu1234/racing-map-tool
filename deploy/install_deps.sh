#!/usr/bin/env bash
# ============================================================
# 安装 Alibaba Cloud Linux 3.2104 运行依赖:
#   JDK 17 / Maven / Node.js 18+ / MySQL 8(或 MariaDB) /
#   Redis / Python 3.8+ / PaddleOCR(可选) / Tesseract(尽力而为)
#
# 用法: sudo bash deploy/install_deps.sh [--no-ocr] [--no-gpu] [--update]
# 说明: 检测到 NVIDIA GPU 时自动安装 GPU 版 PaddlePaddle(失败自动回退 CPU 版);
#        OCR 服务启动时也会再次自动检测,有可用 GPU 即用 GPU 推理
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

NO_OCR=0
NO_GPU=0
UPDATE=0
for arg in "$@"; do
  case "$arg" in
    --no-ocr) NO_OCR=1 ;;
    --no-gpu) NO_GPU=1 ;;
    --update) UPDATE=1 ;;
    *) echo "[提示] 忽略未知参数: $arg" ;;
  esac
done

log()  { echo -e "\033[32m[OK]\033[0m $*"; }
warn() { echo -e "\033[33m[警告]\033[0m $*"; }
fail() { echo -e "\033[31m[错误]\033[0m $*" >&2; exit 1; }

[[ "$EUID" -eq 0 ]] || fail "请以 root 运行: sudo bash deploy/install_deps.sh"
command -v dnf >/dev/null 2>&1 || fail "未找到 dnf,请确认系统为 Alibaba Cloud Linux 3 / AnolisOS / RHEL 系"

if [[ -f /etc/os-release ]]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  echo "检测到系统: ${PRETTY_NAME:-$NAME $VERSION_ID}"
fi

# ---------- 0. 基础工具 ----------
echo "== 0/7 安装基础工具 =="
dnf -y install curl tar xz wget unzip rsync >/dev/null 2>&1 \
  || dnf -y install curl tar xz wget unzip rsync

if [[ "$UPDATE" == "1" ]]; then
  echo "== 更新软件包(可选) =="
  dnf -y update || warn "dnf update 失败,继续安装"
else
  dnf -y makecache >/dev/null 2>&1 || warn "dnf makecache 失败(网络?),继续安装"
fi

# ---------- 1. JDK 17 ----------
echo "== 1/7 安装 JDK 17 =="
if ! command -v javac >/dev/null 2>&1; then
  dnf -y install java-17-openjdk-devel >/dev/null 2>&1 \
    || dnf -y install java-17-openjdk >/dev/null 2>&1 \
    || fail "JDK 17 安装失败"
fi
javac -version

# ---------- 2. Maven ----------
echo "== 2/7 安装 Maven =="
command -v mvn >/dev/null 2>&1 || dnf -y install maven >/dev/null 2>&1 || fail "Maven 安装失败"
mvn -version | head -1

# ---------- 3. Node.js 18+ ----------
node_ok() {
  command -v node >/dev/null 2>&1 \
    && major="$(node -v | sed 's/^v//' | cut -d. -f1)" \
    && [[ "$major" -ge 18 ]]
}
echo "== 3/7 安装 Node.js 18+ =="
if ! node_ok; then
  dnf -y module enable nodejs:18 >/dev/null 2>&1 || true
  dnf -y install nodejs >/dev/null 2>&1 || true
fi
if ! node_ok; then
  warn "dnf 源中 Node 版本不足,从 npmmirror 下载 Node 20 LTS"
  NODE_VERSION="20.19.0"
  NODE_TARBALL="/tmp/node-v${NODE_VERSION}-linux-x64.tar.xz"
  curl -fsSL -o "$NODE_TARBALL" \
    "https://npmmirror.com/mirrors/node/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz" \
    || fail "Node 下载失败,请检查网络"
  tar -xJf "$NODE_TARBALL" -C /usr/local --strip-components=1
  rm -f "$NODE_TARBALL"
fi
node_ok || fail "Node.js 安装失败"
log "Node $(node -v) / npm $(npm -v)"

# ---------- 4. MySQL 8(失败则 MariaDB) ----------
echo "== 4/7 安装 MySQL 8 / MariaDB =="
if ! systemctl list-unit-files --type=service 2>/dev/null | grep -Eq '^(mysqld|mariadb)\.service'; then
  dnf -y module enable mysql:8.0 >/dev/null 2>&1 || true
  dnf -y install mysql-server >/dev/null 2>&1 || true
  if ! systemctl list-unit-files --type=service 2>/dev/null | grep -q '^mysqld\.service'; then
    dnf -y install mysql-server >/dev/null 2>&1 || true
  fi
  if ! systemctl list-unit-files --type=service 2>/dev/null | grep -q '^mysqld\.service'; then
    warn "MySQL 8 不可用,安装 MariaDB"
    dnf -y install mariadb-server >/dev/null 2>&1 || fail "MariaDB 安装失败"
  fi
fi
if systemctl list-unit-files --type=service 2>/dev/null | grep -q '^mysqld\.service'; then
  systemctl enable --now mysqld >/dev/null 2>&1 || warn "mysqld 启动失败"
else
  systemctl enable --now mariadb >/dev/null 2>&1 || warn "mariadb 启动失败"
fi

# ---------- 5. Redis ----------
echo "== 5/7 安装 Redis =="
systemctl list-unit-files --type=service 2>/dev/null | grep -q '^redis\.service' \
  || dnf -y install redis >/dev/null 2>&1 || fail "Redis 安装失败"
systemctl enable --now redis >/dev/null 2>&1 || warn "Redis 启动失败"
redis-cli ping >/dev/null 2>&1 && log "Redis 运行中" || warn "Redis 未响应"

# ---------- 6. Python + PaddleOCR(可选) ----------
echo "== 6/7 配置 Python + PaddleOCR(可选) =="
PY_BIN=""
for cand in python3.11 python3.10 python3.9 python3.8 python3; do
  if command -v "$cand" >/dev/null 2>&1; then
    ver="$("$cand" -c 'import sys; print("%d.%d" % sys.version_info[:2])' 2>/dev/null || echo "0.0")"
    major="${ver%%.*}"
    minor="${ver##*.}"
    if [[ "$major" -gt 3 ]] || { [[ "$major" -eq 3 ]] && [[ "$minor" -ge 8 ]]; }; then
      PY_BIN="$cand"
      break
    fi
  fi
done
if [[ -z "$PY_BIN" ]]; then
  dnf -y install python38 >/dev/null 2>&1 && PY_BIN=python3.8 || PY_BIN=python3
fi
"$PY_BIN" --version

OCR_VENV="$PROJECT_ROOT/ocr-service/.venv"
if [[ "$NO_OCR" == "0" ]]; then
  echo "    安装 PaddleOCR 依赖(数百 MB,耗时较长)..."
  dnf -y install libgomp glib2 libXext libXrender libSM libglvnd-glx >/dev/null 2>&1 || true

  # 检测 NVIDIA GPU(nvidia-smi 优先,lspci 兜底)
  HAS_GPU=0
  if [[ "$NO_GPU" == "0" ]]; then
    if command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi -L >/dev/null 2>&1; then
      HAS_GPU=1
    elif command -v lspci >/dev/null 2>&1 && lspci 2>/dev/null | grep -Eqi 'vga.*nvidia|3d.*nvidia'; then
      HAS_GPU=1
    fi
  fi
  [[ "$HAS_GPU" == "1" ]] && echo "    检测到 NVIDIA GPU,安装 GPU 版 PaddlePaddle" \
    || echo "    未检测到 GPU,安装 CPU 版 PaddlePaddle"

  if "$PY_BIN" -m venv "$OCR_VENV" 2>/dev/null; then
    PIP_INDEX_URL="${PIP_INDEX_URL:-https://pypi.tuna.tsinghua.edu.cn/simple}"
    "$OCR_VENV/bin/pip" install -q --upgrade pip -i "$PIP_INDEX_URL" 2>/dev/null || true
    OCR_OK=0
    if [[ "$HAS_GPU" == "1" ]]; then
      # 官方 CUDA 12.6 源(可用 PADDLE_GPU_INDEX 覆盖);paddleocr 3.x 不依赖 CPU 版 paddle,可安全共存
      PADDLE_GPU_INDEX="${PADDLE_GPU_INDEX:-https://www.paddlepaddle.org.cn/packages/stable/cu126/}"
      "$OCR_VENV/bin/pip" uninstall -y paddlepaddle >/dev/null 2>&1 || true
      if "$OCR_VENV/bin/pip" install -q paddlepaddle-gpu -i "$PADDLE_GPU_INDEX" 2>/dev/null \
          && "$OCR_VENV/bin/pip" install -q paddleocr -i "$PIP_INDEX_URL" 2>/dev/null; then
        OCR_OK=1
      else
        warn "GPU 版 PaddlePaddle 安装失败,回退 CPU 版"
        "$OCR_VENV/bin/pip" uninstall -y paddlepaddle-gpu >/dev/null 2>&1 || true
        "$OCR_VENV/bin/pip" install -q paddlepaddle paddleocr -i "$PIP_INDEX_URL" 2>/dev/null && OCR_OK=1 || true
      fi
    else
      "$OCR_VENV/bin/pip" install -q paddlepaddle paddleocr -i "$PIP_INDEX_URL" 2>/dev/null && OCR_OK=1 || true
    fi
    if [[ "$OCR_OK" == "1" ]]; then
      if "$OCR_VENV/bin/python" -c "import cv2, numpy, paddleocr" >/dev/null 2>&1; then
        log "PaddleOCR 依赖安装完成($([[ "$HAS_GPU" == "1" ]] && echo GPU 版 || echo CPU 版))"
      else
        warn "PaddleOCR 导入验证失败,尝试补充 opencv-python-headless"
        "$OCR_VENV/bin/pip" install -q opencv-python-headless -i "$PIP_INDEX_URL" 2>/dev/null || true
      fi
    else
      warn "PaddleOCR 安装失败(网络/源问题),可稍后重跑本脚本;后端将回退 Tesseract"
    fi
  else
    warn "Python venv 创建失败,跳过 PaddleOCR(后端回退 Tesseract)"
  fi
else
  echo "    已跳过 PaddleOCR(--no-ocr)"
fi

# ---------- 7. Tesseract 回退引擎(尽力而为) ----------
echo "== 7/7 安装 Tesseract 回退引擎(尽力而为) =="
dnf -y install epel-release >/dev/null 2>&1 || true
if ! dnf -y install tesseract tesseract-langpack-chi-sim leptonica >/dev/null 2>&1; then
  dnf -y install tesseract tesseract-langpack-chi_sim leptonica >/dev/null 2>&1 \
    || warn "Tesseract 安装失败,OCR 将仅依赖 PaddleOCR"
fi

# ---------- 防火墙 ----------
if systemctl is-active firewalld >/dev/null 2>&1; then
  firewall-cmd --permanent --add-port=8080/tcp >/dev/null 2>&1 || true
  firewall-cmd --reload >/dev/null 2>&1 || true
  log "防火墙已放行 8080/tcp"
fi

echo ""
echo "=========================================================="
echo "  依赖安装完成"
echo "  JDK  : $(javac -version 2>&1)"
echo "  Maven: $(mvn -version 2>/dev/null | head -1)"
echo "  Node : $(node -v 2>/dev/null) / npm $(npm -v 2>/dev/null)"
echo "  DB   : $(systemctl list-unit-files --type=service 2>/dev/null | grep -Eo '^(mysqld|mariadb)\.service' | head -1)"
echo "  Redis: $(redis-cli ping 2>/dev/null || echo '未响应')"
echo "  OCR  : $([[ "$NO_OCR" == 0 && -x "$OCR_VENV/bin/python" ]] && echo "PaddleOCR venv 就绪(GPU: $(nvidia-smi -L >/dev/null 2>&1 && echo 检测到 || echo 未检测到))" || echo "已跳过/失败(Tesseract 回退)")"
echo "=========================================================="
