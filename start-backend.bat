@echo off
chcp 65001 >nul
echo ========================================
echo  巅峰极速 · 大分图查询工具 - 后端启动
echo ========================================
echo.

set JAVA_HOME=C:\Program Files\Java\latest\jdk-21
set PATH=%JAVA_HOME%\bin;%PATH%
set MVN_CMD=C:\Users\admin\.m2\wrapper\dists\apache-maven-3.8.4-bin\52ccbt68d252mdldqsfsn03jlf\apache-maven-3.8.4\bin\mvn.cmd

echo [1/3] 检查 Java 版本:
java -version
echo.

cd /d "%~dp0backend"

echo [2/3] 使用 Maven 编译打包...
if not exist "%MVN_CMD%" (
    echo 错误: 未找到 Maven，请检查路径
    pause
    exit /b 1
)
echo 使用 Maven: %MVN_CMD%
call "%MVN_CMD%" clean package -DskipTests -q -s "%~dp0maven-settings.xml"
if %ERRORLEVEL% neq 0 (
    echo 编译失败，错误码: %ERRORLEVEL%
    pause
    exit /b 1
)
echo 编译成功!
echo.

echo [3/3] 启动后端服务...
echo 后端将在 http://localhost:8080 启动
echo 按 Ctrl+C 停止服务
echo.

java -jar target\racing-map-tool-1.0.0.jar

pause
