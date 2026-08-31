<#
.SYNOPSIS
巅峰极速 · 大分图查询工具 - 一键启动

.DESCRIPTION
自动启动 OCR 识别服务(5001)、后端(8080)、用户端(3000)、管理后台(3100)。
已运行的服务自动跳过;后端 jar 缺失或源码有更新时自动重新构建。

.PARAMETER Build
强制重新构建后端 jar

.PARAMETER NoOcr
不启动 OCR 识别服务

.PARAMETER NoBrowser
启动完成后不自动打开浏览器

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\start_all.ps1
#>
param(
    [switch]$Build,
    [switch]$NoOcr,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Continue'
$Root = $PSScriptRoot
$Logs = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $Logs | Out-Null

# 单实例锁:避免多个启动脚本同时运行导致服务重复启动
$startMutex = New-Object System.Threading.Mutex($false, 'Global\RacingMapToolStartAll')
$mutexAcquired = $false
try { $mutexAcquired = $startMutex.WaitOne(0) } catch { $mutexAcquired = $true }
if (-not $mutexAcquired) {
    Write-Host '[提示] 已有启动脚本正在运行,本实例退出' -ForegroundColor Yellow
    exit 0
}

function Write-Step([string]$Msg) { Write-Host "`n==> $Msg" -ForegroundColor Cyan }
function Write-Ok([string]$Msg)   { Write-Host "[OK] $Msg" -ForegroundColor Green }
function Write-Warn([string]$Msg) { Write-Host "[警告] $Msg" -ForegroundColor Yellow }
function Write-Err([string]$Msg)  { Write-Host "[错误] $Msg" -ForegroundColor Red; exit 1 }

function Test-Port([int]$Port) {
    try {
        Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop | Out-Null
        return $true
    } catch {
        # Get-NetTCPConnection 可能因权限被拒(如受限环境),改用 netstat 兜底
        $found = netstat -ano | Select-String ":$Port\s" | Select-String 'LISTENING' | Select-Object -First 1
        return $null -ne $found
    }
}

function Start-Logged([string]$FilePath, [string]$ArgStr, [string]$WorkDir, [string]$LogName) {
    $out = Join-Path $Logs "$LogName.out.log"
    $err = Join-Path $Logs "$LogName.err.log"
    $p = Start-Process -FilePath $FilePath -ArgumentList $ArgStr -WorkingDirectory $WorkDir `
        -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden -PassThru
    $p.Id | Out-File (Join-Path $Logs "$LogName.pid") -Encoding ascii
    return $p
}

# ---------- 0. 环境检查 ----------
Write-Step '0/6 环境检查'
foreach ($tool in 'node', 'npm', 'java', 'python') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        Write-Err "未找到 $tool,请先安装并加入 PATH"
    }
}
Write-Ok 'Node / npm / Java / Python 均已就绪'

$mysqlRunning = Get-Service -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match '^mysql' -and $_.Status -eq 'Running' } |
    Select-Object -First 1
if ($mysqlRunning) {
    Write-Ok "MySQL 服务运行中 ($($mysqlRunning.Name))"
} else {
    $mysqlSvc = Get-Service -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '^mysql' } | Select-Object -First 1
    if ($mysqlSvc) {
        Write-Host "启动 MySQL 服务($($mysqlSvc.Name)) ..."
        Start-Service $mysqlSvc.Name
    } else {
        Write-Warn '未找到 MySQL 服务,后端将无法连接数据库'
    }
}

if (Get-Command redis-cli -ErrorAction SilentlyContinue) {
    cmd /c "redis-cli ping >nul 2>nul"
    if ($LASTEXITCODE -eq 0) {
        Write-Ok 'Redis 运行中'
    } else {
        Write-Host '启动 Redis ...'
        $redisBin = (Get-Command redis-server -ErrorAction SilentlyContinue).Source
        if ($redisBin) {
            $redisDir = Split-Path $redisBin
            $conf = Join-Path $redisDir 'redis.windows.conf'
            $args = if (Test-Path $conf) { @("`"$conf`"") } else { @() }
            $p = Start-Process -FilePath $redisBin -ArgumentList $args `
                -WorkingDirectory $redisDir -WindowStyle Hidden -PassThru
            Start-Sleep -Seconds 1
            cmd /c "redis-cli ping >nul 2>nul"
            if ($LASTEXITCODE -eq 0) {
                Write-Ok "Redis 已启动 (PID $($p.Id))"
            } else {
                Write-Warn 'Redis 启动失败,本次不启用缓存(不影响核心功能)'
            }
        } else {
            Write-Warn '未找到 redis-server(缓存功能不可用,不影响核心功能)'
        }
    }
} else {
    Write-Warn '未安装 Redis(不影响后端启动,仅缓存功能不可用)'
}

# ---------- 1. OCR 识别服务 ----------
if ($NoOcr) {
    Write-Step '1/6 OCR 识别服务 (5001)'
    Write-Warn '已跳过 (--NoOcr)'
} else {
    Write-Step '1/6 OCR 识别服务 (5001)'
    if (Test-Port 5001) {
        Write-Ok 'OCR 服务已在运行,跳过'
    } else {
        Write-Host '启动 OCR 服务 ...'
        $p = Start-Logged 'python' 'ocr_server.py --port 5001 --models both' (Join-Path $Root 'ocr-service') 'ocr'
        # 模型预加载需要 30-60 秒,轮询 /health 直到就绪(最多 120 秒),避免后端启动后 OCR 仍不可用
        $ocrReady = $false
        for ($i = 0; $i -lt 60; $i++) {
            Start-Sleep -Seconds 2
            if ($p.HasExited) { break }
            try {
                $r = Invoke-WebRequest -Uri 'http://127.0.0.1:5001/health' -UseBasicParsing -TimeoutSec 2
                if ($r.StatusCode -eq 200) { $ocrReady = $true; break }
            } catch {
                # 未就绪,继续等待
            }
        }
        if ($ocrReady) {
            Write-Ok "OCR 服务已就绪 (PID $($p.Id))"
        } else {
            Write-Warn 'OCR 服务启动超时或失败,最近日志:'
            Get-Content (Join-Path $Logs 'ocr.err.log') -Tail 20 -ErrorAction SilentlyContinue
            Get-Content (Join-Path $Logs 'ocr.out.log') -Tail 20 -ErrorAction SilentlyContinue
        }
    }
}

# ---------- 2. 后端构建 ----------
Write-Step '2/6 后端构建'
$jar = Join-Path $Root 'backend\target\racing-map-tool-1.0.0.jar'
$newestSrc = Get-ChildItem (Join-Path $Root 'backend\src') -Recurse -File -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
$needBuild = $Build -or -not (Test-Path $jar) -or
    ($newestSrc -and $newestSrc.LastWriteTime -gt (Get-Item $jar).LastWriteTime)
if ($needBuild) {
    Write-Host '构建后端 (mvn clean package -DskipTests) ...'
    $mvn = (Get-Command mvn -ErrorAction SilentlyContinue).Source
    if (-not $mvn) { Write-Err '未找到 Maven' }
    Push-Location (Join-Path $Root 'backend')
    try {
        & $mvn clean package -DskipTests -s (Join-Path $Root 'maven-settings.xml') -q
        if ($LASTEXITCODE -ne 0) { Write-Err '后端构建失败' }
    } finally {
        Pop-Location
    }
    Write-Ok '后端构建完成'
} else {
    Write-Ok '后端 jar 已是最新,跳过构建'
}

# ---------- 3. 后端服务 ----------
Write-Step '3/6 后端服务 (8080)'
if (Test-Port 8080) {
    Write-Ok '后端已在运行,跳过'
} else {
    Write-Host '启动后端 (java -jar) ...'
    $p = Start-Logged 'java' "-Xms256m -Xmx1g -jar `"$jar`"" (Join-Path $Root 'backend') 'backend'
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 2
        try {
            $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8080/api/maps' -UseBasicParsing -TimeoutSec 2
            if ($r.StatusCode -eq 200) { $ready = $true; break }
        } catch {
            if ($p.HasExited) { break }
        }
    }
    if ($ready -and -not $p.HasExited) {
        Write-Ok "后端已就绪 (PID $($p.Id))"
    } else {
        Write-Warn '后端启动超时或失败,最近日志:'
        Get-Content (Join-Path $Logs 'backend.err.log') -Tail 30 -ErrorAction SilentlyContinue
        Get-Content (Join-Path $Logs 'backend.out.log') -Tail 30 -ErrorAction SilentlyContinue
    }
}

# ---------- 4. 用户端 ----------
Write-Step '4/6 用户端 (3000)'
if (Test-Port 3000) {
    Write-Ok '用户端已在运行,跳过'
} else {
    Write-Host '启动用户端 (npm run dev) ...'
    $p = Start-Logged 'npm.cmd' 'run dev' (Join-Path $Root 'frontend') 'frontend'
    Start-Sleep -Seconds 4
    if (Test-Port 3000) {
        Write-Ok "用户端已启动 (PID $($p.Id))"
    } else {
        Write-Warn '用户端启动中,日志见 logs\frontend.out.log'
    }
}

# ---------- 5. 管理后台 ----------
Write-Step '5/6 管理后台 (3100)'
if (Test-Port 3100) {
    Write-Ok '管理后台已在运行,跳过'
} else {
    Write-Host '启动管理后台 (npm run dev) ...'
    $p = Start-Logged 'npm.cmd' 'run dev' (Join-Path $Root 'frontend-admin') 'admin'
    Start-Sleep -Seconds 4
    if (Test-Port 3100) {
        Write-Ok "管理后台已启动 (PID $($p.Id))"
    } else {
        Write-Warn '管理后台启动中,日志见 logs\admin.out.log'
    }
}

# ---------- 6. 汇总 ----------
Write-Step '6/6 完成'
Write-Host ''
Write-Host '============================================' -ForegroundColor Cyan
Write-Host '  启动完成!' -ForegroundColor Cyan
Write-Host ''
Write-Host '  用户端:   http://localhost:3000'
Write-Host '  管理后台: http://localhost:3100  (admin / admin123)'
Write-Host '  后端/API: http://localhost:8080'
Write-Host '  OCR:      http://127.0.0.1:5001'
Write-Host ''
Write-Host "  日志目录: $Logs"
Write-Host '  停止服务: Get-Content logs\*.pid | ForEach-Object { Stop-Process -Id $_ -Force }'
Write-Host '============================================' -ForegroundColor Cyan
Write-Host ''

try { $startMutex.ReleaseMutex() } catch { }

if (-not $NoBrowser) {
    Start-Process 'http://localhost:3000'
}
