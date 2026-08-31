# -*- coding: utf-8 -*-
"""
PaddleOCR 本地识别服务

启动:
    python ocr_service/ocr_server.py [--port 5001] [--models lazy|both|accuracy|fast]

接口:
    POST /ocr     body=原始图片字节(Content-Type: application/octet-stream)
                  可选查询参数:
                    mode=fast     小模型+超大图自动缩小,速度快,适合禁图倒计时场景
                    enhance=1     强制对比度增强(低清晰度截图用,默认仅在低置信时自动启用)
                 默认 accuracy(中等模型,精度优先,适合分数截图识别)
                  -> {"lines":[{"text":"...","conf":0.99,"y":123}, ...]}
    GET  /health  -> {"ok":true}

CPU 优化(无 GPU 时):
    - 自动使用全部逻辑核;MKLDNN(oneDNN)在 Paddle 3.x 与 PP-OCRv6 不兼容时自动关闭并重试
    - fast 模式大图自动缩小到长边 2000px 内;accuracy 模式默认不缩放(保精度),
      超大图自动缩小到长边 2500px 内(可设 PADDLE_MAX_SIDE_ACC 调整),小图自动放大
    - 首轮无结果时自动用增强预处理重试一次(有结果则保留,避免重试覆盖有效行)
    - 模型默认按需加载(lazy),减少启动时间与内存占用
GPU 自动加速:
    - 启动时自动检测 CUDA GPU(安装 paddlepaddle-gpu 后),检测到即用 GPU 推理,
      未检测到/初始化失败自动回退 CPU,无需改配置
    可用环境变量覆盖:
        PADDLE_DEVICE=auto|gpu|cpu     推理设备:auto 自动检测(默认);gpu/cpu 强制指定
        PADDLE_GPU_MEM=4000           保留参数(PaddleOCR 3.x 自动管理显存)
        PADDLE_MKLDNN=0|1              强制关闭/开启 MKLDNN(默认自动,失败自动回退关闭)
        PADDLE_CPU_THREADS=4           指定推理线程数
        PADDLE_USE_ONNX=1              改用 ONNX Runtime(需 pip install onnxruntime)
        PADDLE_MAX_SIDE_ACC=2500       accuracy 模式输入长边上限(0=不缩放)
        PADDLE_MAX_SIDE_FAST=2000      fast 模式输入长边上限(像素)
        PADDLE_AUTO_RETRY_CONF=0.72    保留参数(仅首轮无结果时重试,不再按置信度替换)
"""

import argparse
import json
import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import cv2
import numpy as np


_ocr = {}
_lock = threading.Lock()
_mkldnn_broken = set()

# 推理线程数:默认使用全部逻辑核
CPU_THREADS = int(os.environ.get("PADDLE_CPU_THREADS", str(os.cpu_count() or 4)))
def _mkldnn_default():
    """是否启用 MKLDNN:环境变量优先;未指定时 Paddle 3.x 自动关闭。
    注意:不能在模块加载时 import paddle——本机 paddle 与 torch 同进程时,
    先 import paddle 再加载 torch(paddleocr→modelscope 依赖)会触发 shm.dll 加载失败。"""
    v = os.environ.get("PADDLE_MKLDNN")
    if v is not None:
        return v == "1"
    paddle_mod = sys.modules.get("paddle")
    if paddle_mod is not None and getattr(paddle_mod, "__version__", "").startswith("3."):
        print("[ocr] Paddle 3.x + MKLDNN 与 PP-OCRv6 存在兼容问题,默认关闭 MKLDNN", flush=True)
        return False
    return True


# MKLDNN(oneDNN) CPU 加速:默认自动,失败时按模式自动回退关闭(实际取值见 _mkldnn_default)
# 可选 ONNX Runtime 推理(需 pip install onnxruntime)
USE_ONNX = os.environ.get("PADDLE_USE_ONNX", "0") == "1"
# 输入图片长边上限,超限等比缩小(INTER_AREA);小图不放大。
# accuracy 模式默认 2500(兼顾速度与精度,4K 截图明显提速);fast 模式默认 2000(速度优先)
MAX_SIDE_ACC = int(os.environ.get("PADDLE_MAX_SIDE_ACC", "2500"))
MAX_SIDE_FAST = int(os.environ.get("PADDLE_MAX_SIDE_FAST", "2000"))
# 保留参数:仅用于日志;重试仅在首轮无结果时触发
AUTO_RETRY_CONF = float(os.environ.get("PADDLE_AUTO_RETRY_CONF", "0.72"))
ENHANCE_PARAM = "enhance=1"
# 推理设备:auto=有可用 CUDA GPU 用 GPU,否则 CPU;也可强制 gpu / cpu
PADDLE_DEVICE = os.environ.get("PADDLE_DEVICE", "auto").strip().lower()
# GPU 显存上限(MB,PaddleOCR 的 gpu_mem 参数)
PADDLE_GPU_MEM = int(os.environ.get("PADDLE_GPU_MEM", "4000"))
# 设备检测结果缓存: None=未检测 / "cpu" / "gpu"
_device = None


def _set_device(device):
    global _device
    _device = device


def resolve_device():
    """自动检测:有可用 CUDA GPU 用 GPU,否则 CPU;PADDLE_DEVICE 可强制指定"""
    global _device
    if _device is not None:
        return _device
    if PADDLE_DEVICE in ("cpu", "gpu"):
        _device = PADDLE_DEVICE
        return _device
    try:
        import paddle
        if paddle.device.is_compiled_with_cuda() and paddle.device.cuda.device_count() > 0:
            _device = "gpu"
        else:
            _device = "cpu"
    except Exception:  # noqa: BLE001
        _device = "cpu"
    return _device


_MODEL_FAST = ("PP-OCRv6_small_det", "PP-OCRv6_small_rec")
_MODEL_ACC = ("PP-OCRv6_medium_det", "PP-OCRv6_medium_rec")


def _model_names(mode):
    return _MODEL_FAST if mode == "fast" else _MODEL_ACC


def _build_kwargs(mode, device, mkldnn=None, det=None, rec=None):
    kwargs = dict(
        use_doc_orientation_classify=False,
        use_doc_unwarping=False,
        use_textline_orientation=False,
        lang="ch",
    )
    det = det or _model_names(mode)[0]
    rec = rec or _model_names(mode)[1]
    # 始终显式指定本地模型名:避免 PaddleOCR 走默认解析(引入 modelscope/torch,
    # 本机环境可能触发 torch shm.dll 加载失败),且确保使用本地缓存模型
    kwargs.update(
        text_detection_model_name=det,
        text_recognition_model_name=rec,
    )
    if device == "gpu":
        kwargs["device"] = "gpu"
    else:
        kwargs["device"] = "cpu"
        kwargs["enable_mkldnn"] = True if mkldnn is None else mkldnn
        kwargs["cpu_threads"] = CPU_THREADS
        if USE_ONNX:
            kwargs["use_onnx"] = True
    return kwargs


def _build_ocr(mode):
    from paddleocr import PaddleOCR
    # 先导入 paddleocr(torch),再 import paddle:顺序反了会触发 torch shm.dll 加载失败
    device = resolve_device()
    mkldnn = _mkldnn_default() and mode not in _mkldnn_broken
    kwargs = _build_kwargs(mode, device, mkldnn)
    try:
        return PaddleOCR(**kwargs)
    except Exception as e:  # noqa: BLE001
        if device == "gpu":
            # GPU 初始化失败(驱动/显存/版本不匹配)→ 自动回退 CPU
            print("[ocr] GPU 初始化失败,自动回退 CPU: %s" % e, flush=True)
            _set_device("cpu")
            kwargs = _build_kwargs(mode, "cpu", mkldnn)
            try:
                return PaddleOCR(**kwargs)
            except Exception:
                pass
        if mode == "fast":
            # 小模型缺失/损坏 → 回退 medium,保证服务可用
            try:
                print("[ocr] fast 小模型加载失败,回退 medium: %s" % e, flush=True)
                return PaddleOCR(**(_build_kwargs(mode, resolve_device(), mkldnn,
                                                  det=_MODEL_ACC[0], rec=_MODEL_ACC[1])))
            except Exception:
                pass
        elif kwargs.pop("use_onnx", False):
            print("[ocr] ONNX 初始化失败,回退 Paddle 原生推理: %s" % e, flush=True)
            try:
                return PaddleOCR(**kwargs)
            except Exception:
                pass
        # 兼容 PaddleOCR 2.x:去掉 3.x 独有参数重试
        legacy = {k: v for k, v in kwargs.items()
                  if k not in ("use_doc_orientation_classify", "use_doc_unwarping",
                               "use_textline_orientation", "device")}
        return PaddleOCR(**legacy)


def get_ocr(mode="accuracy", rebuild=False):
    if mode not in _ocr or rebuild:
        with _lock:
            if mode not in _ocr or rebuild:
                _ocr[mode] = _build_ocr(mode)
    return _ocr[mode]


def _resize(img, mode):
    h, w = img.shape[:2]
    long_side = max(h, w)
    limit = MAX_SIDE_FAST if mode == "fast" else MAX_SIDE_ACC
    if limit > 0 and long_side > limit:
        scale = limit / float(long_side)
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    h, w = img.shape[:2]
    short_side = min(h, w)
    # 小图文字过小识别率差 → 放大到短边 900px
    if short_side < 700:
        scale = 900.0 / short_side
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)
    return img


def _enhance(img):
    """灰度 + CLAHE 对比度增强:对压缩/低对比度截图提升识别率(仅开销很小的一次 CLAHE)"""
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    return clahe.apply(gray)


def _predict_once(img, ocr):
    try:
        # PaddleOCR 3.x
        result = ocr.predict(input=img)
        lines = []
        for res in result:
            texts = res.get("rec_texts") or []
            scores = res.get("rec_scores") or []
            polys = res.get("rec_polys") or []
            for i, text in enumerate(texts):
                conf = float(scores[i]) if i < len(scores) else 0.0
                if i < len(polys) and len(polys[i]):
                    xs = [p[0] for p in polys[i]]
                    ys = [p[1] for p in polys[i]]
                    x = float(min(xs))
                    y = float(min(ys))
                else:
                    x = 0.0
                    y = 0.0
                lines.append({"text": str(text), "conf": conf, "x": x, "y": y})
        return lines
    except (AttributeError, TypeError):
        # PaddleOCR 2.x 兼容
        result = ocr.ocr(img, cls=True)
        lines = []
        for page in result or []:
            for item in page or []:
                box, (text, conf) = item
                if len(box):
                    xs = [p[0] for p in box]
                    ys = [p[1] for p in box]
                    x = float(min(xs))
                    y = float(min(ys))
                else:
                    x = 0.0
                    y = 0.0
                lines.append({"text": str(text), "conf": conf, "x": x, "y": y})
        return lines


def _predict(img, ocr, mode):
    """识别;MKLDNN 与 PP-OCRv6 兼容问题导致推理失败时,自动关闭 MKLDNN 重建模型重试一次"""
    try:
        return _predict_once(img, ocr)
    except Exception as e:  # noqa: BLE001
        msg = str(e).lower()
        is_onednn = "onednn" in msg or "mkldnn" in msg or isinstance(e, NotImplementedError)
        if not is_onednn or mode in _mkldnn_broken:
            raise
        print("[ocr] MKLDNN 推理失败(%s),自动关闭 MKLDNN 重试: %s"
              % (type(e).__name__, e), flush=True)
        _mkldnn_broken.add(mode)
        ocr2 = get_ocr(mode, rebuild=True)
        return _predict_once(img, ocr2)


def recognize(image_bytes, mode="accuracy", force_enhance=False):
    """识别图片,返回按 y 排序的行列表: [{text, conf, y}]"""
    arr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("无法解码图片(格式不支持或文件损坏)")

    img = _resize(img, mode)
    ocr = get_ocr(mode)

    if force_enhance:
        lines = _predict(_enhance(img), ocr, mode)
        lines.sort(key=lambda x: x["y"])
        return lines

    lines = _predict(img, ocr, mode)
    lines.sort(key=lambda x: x["y"])

    # 首轮无结果时,accuracy 模式用增强预处理重试一次;
    # 有结果则保留原结果,避免增强后的少行高置信结果覆盖完整识别
    if mode != "fast" and not lines:
        retry = _predict(_enhance(img), ocr, mode)
        retry.sort(key=lambda x: x["y"])
        if retry:
            print("[ocr] 首轮无结果,增强重试命中 %d 行" % len(retry), flush=True)
            lines = retry

    return lines


class Handler(BaseHTTPRequestHandler):
    server_version = "PaddleOcrServer/1.0"
    # HTTP/1.1 keep-alive:Java 端复用连接,减少每次请求的建连开销
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        sys.stdout.write("[ocr] %s\n" % (fmt % args))
        sys.stdout.flush()

    def _send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith("/health"):
            self._send_json(200, {"ok": True})
        else:
            self._send_json(404, {"message": "not found"})

    def do_POST(self):
        if not self.path.startswith("/ocr"):
            self._send_json(404, {"message": "not found"})
            return
        mode = "fast" if "mode=fast" in self.path else "accuracy"
        force_enhance = ENHANCE_PARAM in self.path
        t0 = time.time()
        try:
            length = int(self.headers.get("Content-Length") or 0)
            if length <= 0:
                raise ValueError("请求体为空")
            data = self.rfile.read(length)
            lines = recognize(data, mode, force_enhance)
            self._send_json(200, {"lines": lines, "count": len(lines)})
            elapsed = time.time() - t0
            sys.stdout.write(
                "[ocr] POST mode=%s enhance=%s lines=%d elapsed=%.2fs\n"
                % (mode, "1" if force_enhance else "0", len(lines), elapsed))
            sys.stdout.flush()
        except Exception as e:  # noqa: BLE001
            self._send_json(400, {"message": str(e)})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=5001)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--models", default="lazy",
                        choices=["lazy", "both", "accuracy", "fast"],
                        help="lazy=按需加载(默认,省内存/启动快);both=启动时预加载两个模型")
    args = parser.parse_args()

    if args.models == "both":
        print("加载 PaddleOCR 模型(accuracy + fast)...", flush=True)
        get_ocr("accuracy")
        get_ocr("fast")
    elif args.models == "accuracy":
        get_ocr("accuracy")
    elif args.models == "fast":
        get_ocr("fast")

    print("PaddleOCR 就绪(models=%s, device=%s, mkldnn=%s, threads=%s, onnx=%s),监听 http://%s:%s"
          % (args.models, resolve_device(), _mkldnn_default(), CPU_THREADS, USE_ONNX, args.host, args.port),
          flush=True)

    server = ThreadingHTTPServer((args.host, args.port), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
