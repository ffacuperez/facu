@echo off
cls
echo ============================================================
echo    SISTEMA DE RESERVAS DE CANCHAS DEPORTIVAS
echo ============================================================
echo.
echo Iniciando servidor Flask...
echo.
echo IMPORTANTE: NO CIERRES ESTA VENTANA
echo El servidor debe permanecer ejecutandose mientras uses la aplicacion
echo.
echo ============================================================
echo.

cd /d "%~dp0"
py iniciar_servidor.py

pause
