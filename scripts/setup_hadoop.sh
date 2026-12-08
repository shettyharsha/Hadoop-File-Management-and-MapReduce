#!/bin/bash
# ==============================================================================
# Script: setup_hadoop.sh
# College Project: Hadoop File Management and MapReduce Implementation
# ==============================================================================
# Description:
# This script verifies Hadoop and Java prerequisites, checks environment
# variables, starts HDFS and YARN daemons, and verifies running daemons with jps.
# ==============================================================================

echo "=========================================================="
echo " Starting Hadoop Environment Check & Daemon Startup"
echo "=========================================================="

# Step 1: Verify JAVA_HOME environment variable
if [ -z "$JAVA_HOME" ]; then
    echo "[!] Warning: JAVA_HOME is not set."
    echo "    Please set JAVA_HOME before running Hadoop daemons."
    echo "    Example: export JAVA_HOME=/usr/lib/jvm/java-8-openjdk-amd64"
else
    echo "[✓] JAVA_HOME is set to: $JAVA_HOME"
fi

# Step 2: Verify HADOOP_HOME environment variable
if [ -z "$HADOOP_HOME" ]; then
    echo "[!] Warning: HADOOP_HOME is not set."
    echo "    Please set HADOOP_HOME to your Hadoop installation directory."
    echo "    Example: export HADOOP_HOME=/usr/local/hadoop"
    echo "    export PATH=\$PATH:\$HADOOP_HOME/bin:\$HADOOP_HOME/sbin"
else
    echo "[✓] HADOOP_HOME is set to: $HADOOP_HOME"
fi

# Step 3: Check if 'hadoop' command is available on PATH
if ! command -v hadoop &> /dev/null; then
    echo "[x] Error: 'hadoop' command was not found in PATH."
    echo "    Please ensure Hadoop is installed and its bin/ directory is in your PATH."
    exit 1
fi

echo "[✓] Hadoop command found. Checking Hadoop version:"
hadoop version | head -n 2

echo ""
echo "----------------------------------------------------------"
echo " Step 4: Starting Hadoop Distributed File System (HDFS)"
echo "----------------------------------------------------------"
# Note: On a brand new Hadoop setup, you must run 'hdfs namenode -format' once
# before starting HDFS for the very first time. Never re-format if you have existing data.

if command -v start-dfs.sh &> /dev/null; then
    echo "[>] Executing: start-dfs.sh (Starts NameNode, DataNode, SecondaryNameNode)"
    start-dfs.sh
elif [ -n "$HADOOP_HOME" ] && [ -f "$HADOOP_HOME/sbin/start-dfs.sh" ]; then
    echo "[>] Executing: $HADOOP_HOME/sbin/start-dfs.sh"
    "$HADOOP_HOME/sbin/start-dfs.sh"
else
    echo "[!] Could not locate start-dfs.sh directly. Check your Hadoop sbin directory."
fi

echo ""
echo "----------------------------------------------------------"
echo " Step 5: Starting YARN (MapReduce Resource Manager)"
echo "----------------------------------------------------------"
if command -v start-yarn.sh &> /dev/null; then
    echo "[>] Executing: start-yarn.sh (Starts ResourceManager and NodeManager)"
    start-yarn.sh
elif [ -n "$HADOOP_HOME" ] && [ -f "$HADOOP_HOME/sbin/start-yarn.sh" ]; then
    echo "[>] Executing: $HADOOP_HOME/sbin/start-yarn.sh"
    "$HADOOP_HOME/sbin/start-yarn.sh"
else
    echo "[!] Could not locate start-yarn.sh directly. Check your Hadoop sbin directory."
fi

echo ""
echo "----------------------------------------------------------"
echo " Step 6: Verifying Running Daemons using Java jps"
echo "----------------------------------------------------------"
echo "Expected processes for Single-Node Cluster:"
echo " - NameNode"
echo " - DataNode"
echo " - SecondaryNameNode"
echo " - ResourceManager"
echo " - NodeManager"
echo ""
echo "Current running Java processes:"
jps

echo ""
echo "=========================================================="
echo " Hadoop Daemons Initialization Completed"
echo " Web UIs (Default):"
echo " - HDFS NameNode UI:       http://localhost:9870"
echo " - YARN Resource Manager:  http://localhost:8088"
echo "=========================================================="
