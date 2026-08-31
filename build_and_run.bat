@echo off
echo ===== Step 1: Check Maven =====
if exist "C:\Users\admin\.m2\wrapper\dists\apache-maven-3.8.4-bin\52ccbt68d252mdldqsfsn03jlf\apache-maven-3.8.4\bin\mvn.cmd" (
    echo Maven found.
) else (
    echo Maven not found!
    exit /b 1
)

echo ===== Step 2: Build Backend =====
cd /d "f:\racing-map-tool\backend"
echo Building backend...
"C:\Users\admin\.m2\wrapper\dists\apache-maven-3.8.4-bin\52ccbt68d252mdldqsfsn03jlf\apache-maven-3.8.4\bin\mvn.cmd" clean package -DskipTests -s "%~dp0maven-settings.xml"
if %ERRORLEVEL% NEQ 0 (
    echo Backend build failed!
    exit /b 1
)
echo Backend build succeeded!

echo ===== Step 3: Start Backend =====
cd /d "f:\racing-map-tool\backend"
start "racing-map-backend" "C:\Program Files\Java\latest\jdk-21\bin\java.exe" -jar target\racing-map-tool-1.0.0.jar
echo Backend starting on port 8080...

echo ===== Step 4: Install Frontend Dependencies =====
cd /d "f:\racing-map-tool\frontend"
echo Installing frontend dependencies...
"C:\Users\admin\AppData\Roaming\TRAE SOLO CN\ModularData\ai-agent\vm\tools\node\npm.cmd" install
if %ERRORLEVEL% NEQ 0 (
    echo Frontend install failed!
    exit /b 1
)
echo Frontend dependencies installed!

echo ===== Step 5: Start Frontend =====
start "racing-map-frontend" "C:\Users\admin\AppData\Roaming\TRAE SOLO CN\ModularData\ai-agent\vm\tools\node\npm.cmd" run dev
echo Frontend starting on port 3000...

echo ===== All steps completed! =====
