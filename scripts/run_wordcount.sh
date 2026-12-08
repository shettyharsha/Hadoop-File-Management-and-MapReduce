#!/bin/bash
# ==============================================================================
# Script: run_wordcount.sh
# College Project: Hadoop File Management and MapReduce Implementation
# ==============================================================================
# Description:
# This script compiles the Java WordCount MapReduce program using Hadoop's
# classpath libraries, packages it into a JAR file, uploads/verifies input in HDFS,
# safely checks the output directory, executes the MapReduce job on Hadoop, and
# displays and retrieves the final word count results.
# ==============================================================================

# Exit immediately if a command exits with a non-zero status
set -e

# Dynamically locate project directory regardless of invocation path
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# Local configuration variables
SRC_FILE="$PROJECT_DIR/src/WordCount.java"
BUILD_DIR="$PROJECT_DIR/build"
JAR_FILE="$PROJECT_DIR/WordCount.jar"
LOCAL_INPUT="$PROJECT_DIR/input/sample.txt"
LOCAL_OUTPUT_DIR="$PROJECT_DIR/output"
LOCAL_RESULT_FILE="$LOCAL_OUTPUT_DIR/wordcount_result.txt"

# HDFS configuration variables (using /project_demo namespace)
HDFS_INPUT_DIR="/project_demo/mapreduce_input"
HDFS_INPUT_FILE="/project_demo/mapreduce_input/sample.txt"
HDFS_OUTPUT_DIR="/project_demo/mapreduce_output"

echo "======================================================================"
echo "          HADOOP MAPREDUCE WORD COUNT EXECUTION SCRIPT                "
echo "======================================================================"
echo "Project Root: $PROJECT_DIR"
echo "HDFS Input:   $HDFS_INPUT_DIR"
echo "HDFS Output:  $HDFS_OUTPUT_DIR"
echo "======================================================================"

# Step 0: Prerequisites Check
if ! command -v hadoop &> /dev/null; then
    echo "[x] Error: 'hadoop' command not found. Ensure Hadoop is in your PATH."
    exit 1
fi

if ! command -v javac &> /dev/null; then
    echo "[x] Error: 'javac' (Java Compiler) not found in PATH."
    exit 1
fi

# Ensure local directories exist
mkdir -p "$BUILD_DIR"
mkdir -p "$LOCAL_OUTPUT_DIR"

if [ ! -f "$LOCAL_INPUT" ]; then
    echo "[x] Error: Input file '$LOCAL_INPUT' not found!"
    exit 1
fi

if [ ! -f "$SRC_FILE" ]; then
    echo "[x] Error: Java source file '$SRC_FILE' not found!"
    exit 1
fi

# ----------------------------------------------------------------------
# STEP 1: COMPILE JAVA MAPREDUCE PROGRAM USING HADOOP CLASSPATH
# Command: javac -classpath $(hadoop classpath) -d build/ src/WordCount.java
# Description:
#   Hadoop provides all required MapReduce, HDFS, and Common libraries
#   via the command 'hadoop classpath'. We pass this directly to javac.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 1] Compiling WordCount.java with Hadoop Classpath"
echo "======================================================================"
echo "Compiling $SRC_FILE into $BUILD_DIR/ ..."
javac -classpath "$(hadoop classpath)" -d "$BUILD_DIR" "$SRC_FILE"
echo "[✓] Compilation successful. Bytecode generated in: $BUILD_DIR"

# ----------------------------------------------------------------------
# STEP 2: PACKAGE COMPILED CLASSES INTO A JAR FILE
# Command: jar -cvf WordCount.jar -C build/ .
# Description:
#   Creates an archive containing the compiled Java bytecode (.class files)
#   that Hadoop worker nodes can distribute and run.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 2] Packaging Classes into $JAR_FILE"
echo "======================================================================"
jar -cvf "$JAR_FILE" -C "$BUILD_DIR" .
echo "[✓] JAR archive created: $JAR_FILE"
ls -lh "$JAR_FILE"

# ----------------------------------------------------------------------
# STEP 3: PREPARE AND VERIFY INPUT IN HDFS
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 3] Preparing and Verifying HDFS Input Data"
echo "======================================================================"
echo "Creating HDFS input directory: $HDFS_INPUT_DIR"
hdfs dfs -mkdir -p "$HDFS_INPUT_DIR"

echo "Uploading local '$LOCAL_INPUT' to '$HDFS_INPUT_FILE'..."
hdfs dfs -put -f "$LOCAL_INPUT" "$HDFS_INPUT_FILE"

echo "Verifying input file in HDFS:"
hdfs dfs -ls "$HDFS_INPUT_DIR"

if hdfs dfs -test -e "$HDFS_INPUT_FILE"; then
    echo "[✓] Verified: Input file exists in HDFS."
else
    echo "[x] Error: Input file was not found in HDFS!"
    exit 1
fi

# ----------------------------------------------------------------------
# STEP 4: SAFE HANDLING OF OUTPUT DIRECTORY
# Note: Hadoop MapReduce REQUIRES that the output directory does NOT exist
# before execution. If it exists, Hadoop raises FileAlreadyExistsException.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 4] Checking HDFS Output Directory"
echo "======================================================================"
if hdfs dfs -test -e "$HDFS_OUTPUT_DIR"; then
    echo "[!] Existing output directory detected: $HDFS_OUTPUT_DIR"
    echo "Contents of existing output directory:"
    hdfs dfs -ls "$HDFS_OUTPUT_DIR"
    echo "Safely removing previous output directory for clean job run..."
    hdfs dfs -rm -r "$HDFS_OUTPUT_DIR"
    echo "[✓] Previous output directory cleanly removed."
else
    echo "[✓] Output path '$HDFS_OUTPUT_DIR' is clear and ready."
fi

# ----------------------------------------------------------------------
# STEP 5: SUBMIT AND EXECUTE MAPREDUCE JOB
# Command: hadoop jar WordCount.jar WordCount <hdfs_input> <hdfs_output>
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 5] Submitting MapReduce Word Count Job to Hadoop Cluster"
echo "======================================================================"
echo "Command: hadoop jar $JAR_FILE WordCount $HDFS_INPUT_DIR $HDFS_OUTPUT_DIR"
hadoop jar "$JAR_FILE" WordCount "$HDFS_INPUT_DIR" "$HDFS_OUTPUT_DIR"

echo "[✓] MapReduce job execution completed with exit code 0."

# ----------------------------------------------------------------------
# STEP 6: VIEW AND VERIFY RESULTS IN HDFS
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 6] Checking and Displaying Output in HDFS"
echo "======================================================================"
echo "Listing output files in $HDFS_OUTPUT_DIR:"
hdfs dfs -ls "$HDFS_OUTPUT_DIR"

echo ""
echo "Word Count Results from HDFS (part-r-00000):"
echo "----------------------------------------------------------------------"
hdfs dfs -cat "$HDFS_OUTPUT_DIR/part-r-00000"
echo "----------------------------------------------------------------------"

# ----------------------------------------------------------------------
# STEP 7: RETRIEVE RESULTS TO LOCAL PROJECT DIRECTORY
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 7] Retrieving Output to Local File: $LOCAL_RESULT_FILE"
echo "======================================================================"
rm -f "$LOCAL_RESULT_FILE"
hdfs dfs -get "$HDFS_OUTPUT_DIR/part-r-00000" "$LOCAL_RESULT_FILE"

echo "[✓] Output successfully saved locally to: $LOCAL_RESULT_FILE"
echo "Listing local output file details:"
ls -lh "$LOCAL_RESULT_FILE"

echo ""
echo "First 10 lines of retrieved result:"
head -n 10 "$LOCAL_RESULT_FILE"

echo ""
echo "======================================================================"
echo " [SUCCESS] MapReduce Word Count Job Executed and Verified Successfully!"
echo "======================================================================"
