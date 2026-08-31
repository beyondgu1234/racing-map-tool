@echo off
echo Checking Node.js:
node --version
echo.
echo Checking npm:
npm --version
echo.
echo Checking Java:
java -version 2>&1
echo.
echo Checking Maven:
mvn --version 2>&1
echo.
echo Checking MySQL:
mysql --version 2>&1
echo.
echo Done.
pause