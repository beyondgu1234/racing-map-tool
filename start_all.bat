@echo off
setlocal enabledelayedexpansion
title 巅峰极速 · 大分图查询工具 - 一键启动

REM 注意:本文件必须保存为 GBK/ANSI 编码(系统代码页 936),
REM 请勿用 UTF-8 保存,否则中文会被 cmd 解析错乱。

set "ROOT=%~dp0"
cd /d "%ROOT%"

echo ============================================
echo   巅峰极速 · 大分图查询工具
echo   一键启动:后端(8080) + 用户端(3000) + 管理后台(3100)
echo ============================================
echo.

:: ---------- 参数:--install 强制重新安装依赖 ----------
set "FORCE_INSTALL=0"
if /i "%~1"=="--install" set "FORCE_INSTALL=1"

:: ---------- 1. 环境检查 ----------
echo [检查] 运行环境...
where node >nul 2>&1
if errorlevel 1 (
    echo [错误] 未找到 Node.js,请先安装 Node.js 18+
    pause
    exit /b 1
)
where java >nul 2>&1
if errorlevel 1 (
    echo [错误] 未找到 Java,请先安装 JDK 17+
    pause
    exit /b 1
)
where mvn >nul 2>&1
if errorlevel 1 (
    where mvn.cmd >nul 2>&1
    if errorlevel 1 (
        echo [错误] 未找到 Maven,请先安装 Maven 并加入 PATH
        pause
        exit /b 1
    )
)
echo [OK] Node.js / Java / Maven 已就绪
echo.

:: ---------- 2. MySQL 检查 ----------
echo [检查] MySQL 服务...
netstat -ano 2>nul | findstr /c:":3306 " | findstr "LISTENING" >nul
if errorlevel 1 (
    echo [提示] MySQL^(3306^) 未监听,尝试启动 MySQL80 服务...
    net start MySQL80 >nul 2>&1
    if errorlevel 1 (
        echo [警告] 无法自动启动 MySQL80,请确认数据库已运行后重试
    ) else (
        echo [OK] MySQL80 已启动
    )
) else (
    echo [OK] MySQL 已在运行
)
echo.

:: ---------- 3. 安装前端依赖(仅首次或 --install) ----------
if not exist "%ROOT%frontend\node_modules" set "FORCE_INSTALL=1"
if not exist "%ROOT%frontend-admin\node_modules" set "FORCE_INSTALL=1"

if "%FORCE_INSTALL%"=="1" (
    echo [1/5] 安装前端依赖^(使用国内镜像^)...
    pushd "%ROOT%frontend"
    call npm install --registry=https://registry.npmmirror.com
    if errorlevel 1 (
        popd
        echo [错误] 用户端依赖安装失败
        pause
        exit /b 1
    )
    popd

    pushd "%ROOT%frontend-admin"
    call npm install --registry=https://registry.npmmirror.com
    if errorlevel 1 (
        popd
        echo [错误] 管理后台依赖安装失败
        pause
        exit /b 1
    )
    popd
    echo [OK] 依赖安装完成
) else (
    echo [1/5] 依赖已存在,跳过安装^(如需重装请运行 %~nx0 --install^)
)
echo.


:: ---------- 4. 启动 OCR 识别服务(PaddleOCR 本地服务) ----------
netstat -ano 2>nul | findstr /c:":5001 " | findstr "LISTENING" >nul
if errorlevel 1 (
    echo [2/5] 启动 OCR 识别服务 ^(http://127.0.0.1:5001^)...
    start "巅峰极速-OCR服务" powershell -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '%ROOT%ocr-service'; python ocr_server.py --port 5001 --models both"
) else (
    echo [2/5] OCR 识别服务已在运行 ^(5001^),跳过
)
echo.

:: ---------- 4. 启动后端 ----------
netstat -ano 2>nul | findstr /c:":8080 " | findstr "LISTENING" >nul
if errorlevel 1 (
    echo [3/5] 启动后端服务 ^(http://localhost:8080^)...
    start "巅峰极速-后端" powershell -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '%ROOT%backend'; mvn -s '%ROOT%maven-settings.xml' spring-boot:run"
) else (
    echo [3/5] 后端已在运行 ^(8080^),跳过
)

:: 等待后端就绪(轮询 /api/maps,最多 60 秒)
set /a TRIES=0
:WAIT_BACKEND
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:8080/api/maps' -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }" >nul 2>&1
if not errorlevel 1 goto BACKEND_OK
set /a TRIES+=1
if %TRIES% GEQ 60 (
    echo [警告] 后端 60 秒内未就绪,请检查"巅峰极速-后端"窗口的错误信息
    goto START_FRONTENDS
)
timeout /t 1 /nobreak >nul
goto WAIT_BACKEND

:BACKEND_OK
echo [OK] 后端已就绪 (http://localhost:8080)
echo.

:: ---------- 5. 启动用户端 ----------
:START_FRONTENDS
netstat -ano 2>nul | findstr /c:":3000 " | findstr "LISTENING" >nul
if errorlevel 1 (
    echo [4/5] 启动用户端 ^(http://localhost:3000^)...
    start "巅峰极速-用户端" powershell -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '%ROOT%frontend'; npm run dev"
) else (
    echo [4/5] 用户端已在运行 ^(3000^),跳过
)

:: ---------- 6. 启动管理后台 ----------
netstat -ano 2>nul | findstr /c:":3100 " | findstr "LISTENING" >nul
if errorlevel 1 (
    echo [5/5] 启动管理后台 ^(http://localhost:3100^)...
    start "巅峰极速-管理后台" powershell -NoProfile -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '%ROOT%frontend-admin'; npm run dev"
) else (
    echo [5/5] 管理后台已在运行 ^(3100^),跳过
)
echo.

:: 等待前端就绪(最多 30 秒)
set /a TRIES=0
:WAIT_FE1
netstat -ano 2>nul | findstr /c:":3000 " | findstr "LISTENING" >nul
if not errorlevel 1 goto FE1_OK
set /a TRIES+=1
if %TRIES% GEQ 30 (
    echo [警告] 用户端 30 秒内未就绪,请检查"巅峰极速-用户端"窗口
    goto WAIT_FE2
)
timeout /t 1 /nobreak >nul
goto WAIT_FE1

:FE1_OK
echo [OK] 用户端已就绪 (http://localhost:3000)

:WAIT_FE2
set /a TRIES=0
:WAIT_FE2_LOOP
netstat -ano 2>nul | findstr /c:":3100 " | findstr "LISTENING" >nul
if not errorlevel 1 goto FE2_OK
set /a TRIES+=1
if %TRIES% GEQ 30 (
    echo [警告] 管理后台 30 秒内未就绪,请检查"巅峰极速-管理后台"窗口
    goto DONE
)
timeout /t 1 /nobreak >nul
goto WAIT_FE2_LOOP

:FE2_OK
echo [OK] 管理后台已就绪 (http://localhost:3100)

:DONE
echo.
echo ============================================
echo   启动完成!
echo.
echo   用户端:   http://localhost:3000
echo   后端:     http://localhost:8080
echo   管理后台: http://localhost:3100  (默认账号 admin / admin123)
echo.
echo   关闭对应窗口即可停止该服务,本窗口随时可以关闭
echo ============================================
echo.
start "" http://localhost:3000
pause >nul
endlocal
