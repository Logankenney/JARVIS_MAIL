@echo off
rem Jarvis Mail: copies the app into your own profile and adds Desktop and Start menu shortcuts. No admin rights.
setlocal
set "DEST=%LOCALAPPDATA%\Programs\JarvisMail"
if not exist "%DEST%" mkdir "%DEST%"
copy /y "%~dp0JarvisMail.exe" "%DEST%\JarvisMail.exe" >nul || goto :fail
copy /y "%~dp0jarvis-mail.ico" "%DEST%\jarvis-mail.ico" >nul
copy /y "%~dp0Uninstall.cmd" "%DEST%\Uninstall.cmd" >nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=New-Object -ComObject WScript.Shell; foreach($d in @([Environment]::GetFolderPath(Desktop),[Environment]::GetFolderPath(Programs))){$l=$s.CreateShortcut((Join-Path $d Jarvis Mail.lnk)); $l.TargetPath=(Join-Path $env:LOCALAPPDATA Programs\JarvisMail\JarvisMail.exe); $l.IconLocation=(Join-Path $env:LOCALAPPDATA Programs\JarvisMail\jarvis-mail.ico); $l.Description=Jarvis Mail; $l.Save()}" || goto :fail
echo Jarvis Mail is installed. Starting it now.
start "" "%DEST%\JarvisMail.exe"
exit /b 0
:fail
echo Install did not finish. Nothing else was changed.
pause
exit /b 1
