@echo off
title 巅峰极速 - OCR 识别服务
echo ============================================
echo   巅峰极速 - PaddleOCR 识别服务
echo ============================================
echo.
cd /d "%~dp0"
python ocr_server.py --port 5001 --models both
if errorlevel 1 (
    echo [错误] OCR 服务启动失败,请先安装依赖:
    echo   pip install paddlepaddle paddleocr
    pause
)