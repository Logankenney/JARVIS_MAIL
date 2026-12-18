@echo off
rem Removes the app and its shortcuts. Your mail data in %LOCALAPPDATA%\JarvisMail is kept unless you answer Y below.
del "%USERPROFILE%\Desktop\Jarvis Mail.lnk" 2>nul
powershell -NoProfile -Command "Remove-Item -ErrorAction SilentlyContinue (Join-Path ([Environment]::GetFolderPath(Desktop)) Jarvis Mail.lnk),(Join-Path ([Environment]::GetFolderPath(Programs)) Jarvis Mail.lnk)"
del "%LOCALAPPDATA%\Programs\JarvisMail\JarvisMail.exe" 2>nul
del "%LOCALAPPDATA%\Programs\JarvisMail\jarvis-mail.ico" 2>nul
choice /m "Also delete your Jarvis Mail data, settings and document log on this PC"
if errorlevel 2 goto :done
rmdir /s /q "%LOCALAPPDATA%\JarvisMail"
:done
echo Jarvis Mail is removed.
pause
