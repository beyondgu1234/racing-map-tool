@echo off
chcp 65001 >nul
title 巅峰极速 - 大分图查询工具

echo ============================================
echo   巅峰极速 · 大分图查询工具
echo ============================================
echo.

:: 检查 Node.js
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [错误] 未找到 Node.js
    pause
    exit /b 1
)
echo [OK] Node.js: 
node --version

:: 检查 Java
where java >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [错误] 未找到 Java
    pause
    exit /b 1
)
echo [OK] Java: 
java -version

:: 安装前端依赖
echo.
echo [1/4] 安装前端依赖...
cd /d "f:\racing-map-tool\frontend"
call npm install --registry=https://registry.npmmirror.com
if %ERRORLEVEL% NEQ 0 (
    echo [错误] 前端依赖安装失败
    pause
    exit /b 1
)
echo [OK] 前端依赖安装完成

:: 启动 OCR 识别服务
echo.
echo [2/4] 启动 OCR 识别服务 (http://127.0.0.1:5001)...
netstat -ano 2>nul | findstr /c:":5001 " | findstr "LISTENING" >nul
if not errorlevel 1 goto OCR_RUNNING
start "OCR识别服务" powershell -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath 'f:\racing-map-tool\ocr-service'; python ocr_server.py --port 5001 --models both"
powershell -NoProfile -Command "$t=(Get-Date); do { try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5001/health' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Seconds 2 } while (((Get-Date)-$t).TotalSeconds -lt 120); exit 1" >nul 2>&1
if errorlevel 1 (
    echo [警告] OCR 服务 120 秒内未就绪,请查看 logs\ocr.out.log 确认模型加载状态
) else (
    echo [OK] OCR 识别服务已就绪
)
goto OCR_DONE
:OCR_RUNNING
echo [OK] OCR 识别服务已在运行 (5001)
:OCR_DONE

:: 启动后端
echo.
echo [3/4] 启动后端服务...
cd /d "f:\racing-map-tool\backend"
start "racing-backend" cmd /c "mvn -s "%~dp0maven-settings.xml" spring-boot:run"
echo [OK] 后端已启动 (端口 8080)

:: 等待后端启动
echo 等待后端启动...
timeout /t 10 /nobreak >nul

:: 启动前端
echo.
echo [4/4] 启动前端服务...
cd /d "f:\racing-map-tool\frontend"
start "racing-frontend" cmd /c "npm run dev"
echo [OK] 前端已启动 (端口 3000)

echo.
echo ============================================
echo   启动完成！
echo   前端: http://localhost:3000
echo   后端: http://localhost:8080
echo ============================================
timeout /t 3 /nobreak >nul
start http://localhost:3000
exit /b 0
