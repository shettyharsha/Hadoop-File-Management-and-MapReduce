#!/bin/bash
# ==============================================================================
# Script: run_dashboard.sh
# Description: Starts the Flask Web Dashboard for Hadoop Studio
# ==============================================================================
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_DIR"
echo "======================================================================"
echo " Starting Hadoop Studio Web Dashboard"
echo "======================================================================"
echo "Project Root: $PROJECT_DIR"
echo "Starting Flask Server at: http://127.0.0.1:5000"
echo "======================================================================"

python3 web_dashboard/app.py 2>/dev/null || python web_dashboard/app.py
