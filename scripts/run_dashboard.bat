@echo off
title Hadoop Studio Web Dashboard
echo ======================================================================
echo  Starting Hadoop File Management and MapReduce Web Dashboard
echo ======================================================================
cd /d "%~dp0\.."
echo Project Root: %CD%
echo Launching Flask server on http://127.0.0.1:5000 ...
python web_dashboard\app.py
pause
