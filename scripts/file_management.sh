#!/bin/bash
# ==============================================================================
# Script: file_management.sh
# College Project: Hadoop File Management and MapReduce Implementation
# ==============================================================================
# Description:
# This script demonstrates fundamental HDFS (Hadoop Distributed File System)
# operations using standard 'hdfs dfs' commands:
#   Requirement 1: Create directories in HDFS (/project_demo/input)
#   Requirement 2: Add (upload) files to HDFS (input/sample.txt)
#   Requirement 3: List & display file contents (hdfs dfs -ls & -cat)
#   Requirement 4: Retrieve file from HDFS and compare with local original
#   Requirement 5: Delete files and directories (disposable test data)
#
# Safe and repeatable: Keeps /project_demo/input/sample.txt for MapReduce.
# ==============================================================================

# Exit immediately if a command exits with a non-zero status
set -e

# Dynamically locate project root directory regardless of invocation path
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# Local file definitions
LOCAL_INPUT_FILE="$PROJECT_DIR/input/sample.txt"
LOCAL_OUTPUT_DIR="$PROJECT_DIR/output"
LOCAL_DOWNLOAD_FILE="$LOCAL_OUTPUT_DIR/retrieved_sample.txt"

# HDFS directory and file definitions (using /project_demo)
HDFS_BASE_DIR="/project_demo"
HDFS_INPUT_DIR="/project_demo/input"
HDFS_TARGET_FILE="/project_demo/input/sample.txt"

# Disposable test paths for safe deletion demonstration
HDFS_DISPOSABLE_DIR="/project_demo/temp_demo"
HDFS_DISPOSABLE_FILE="/project_demo/temp_demo/disposable_sample.txt"

echo "======================================================================"
echo "          HDFS FILE MANAGEMENT DEMONSTRATION SCRIPT                   "
echo "======================================================================"
echo "Project Root: $PROJECT_DIR"
echo "HDFS Base:    $HDFS_BASE_DIR"
echo "======================================================================"

# Verify that hdfs command is available
if ! command -v hdfs &> /dev/null; then
    echo "[x] Error: 'hdfs' command not found. Ensure Hadoop is in your PATH."
    exit 1
fi

# Ensure local output directory exists
mkdir -p "$LOCAL_OUTPUT_DIR"

# Ensure original input file exists locally
if [ ! -f "$LOCAL_INPUT_FILE" ]; then
    echo "[x] Error: Local input file '$LOCAL_INPUT_FILE' not found."
    exit 1
fi

# ----------------------------------------------------------------------
# REQUIREMENT 1: CREATE DIRECTORIES IN HDFS
# Command: hdfs dfs -mkdir -p <hdfs_path>
# Description:
#   Creates the directory structure in HDFS.
#   The '-p' flag creates parent directories as needed without erroring.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 1] Creating HDFS Directories"
echo "======================================================================"
echo "Creating input directory: $HDFS_INPUT_DIR"
echo "Command: hdfs dfs -mkdir -p $HDFS_INPUT_DIR"
hdfs dfs -mkdir -p "$HDFS_INPUT_DIR"

echo "Creating disposable test directory: $HDFS_DISPOSABLE_DIR"
echo "Command: hdfs dfs -mkdir -p $HDFS_DISPOSABLE_DIR"
hdfs dfs -mkdir -p "$HDFS_DISPOSABLE_DIR"

echo "[✓] Directories created successfully."
echo "Listing $HDFS_BASE_DIR:"
hdfs dfs -ls "$HDFS_BASE_DIR"

# ----------------------------------------------------------------------
# REQUIREMENT 2: ADD (UPLOAD) FILES TO HDFS
# Command: hdfs dfs -put -f <local_path> <hdfs_path>
# Description:
#   Uploads local files to HDFS.
#   The '-f' flag forces overwrite so the script can be rerun cleanly.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 2] Uploading Files to HDFS"
echo "======================================================================"
echo "Uploading local '$LOCAL_INPUT_FILE' to '$HDFS_TARGET_FILE'..."
echo "Command: hdfs dfs -put -f $LOCAL_INPUT_FILE $HDFS_TARGET_FILE"
hdfs dfs -put -f "$LOCAL_INPUT_FILE" "$HDFS_TARGET_FILE"

echo "Uploading a disposable test file to '$HDFS_DISPOSABLE_FILE'..."
echo "Command: hdfs dfs -put -f $LOCAL_INPUT_FILE $HDFS_DISPOSABLE_FILE"
hdfs dfs -put -f "$LOCAL_INPUT_FILE" "$HDFS_DISPOSABLE_FILE"

echo "[✓] Files uploaded successfully."

# ----------------------------------------------------------------------
# REQUIREMENT 3: LIST HDFS DIRECTORY AND VERIFY UPLOADED FILE
# Command: hdfs dfs -ls <hdfs_path>
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 3] Listing HDFS Directory and Verifying File Existence"
echo "======================================================================"
echo "Listing contents of $HDFS_INPUT_DIR:"
echo "Command: hdfs dfs -ls $HDFS_INPUT_DIR"
hdfs dfs -ls "$HDFS_INPUT_DIR"

if hdfs dfs -test -e "$HDFS_TARGET_FILE"; then
    echo "[✓] Verified: Target file '$HDFS_TARGET_FILE' exists in HDFS."
else
    echo "[x] Error: Target file '$HDFS_TARGET_FILE' does not exist in HDFS."
    exit 1
fi

# ----------------------------------------------------------------------
# REQUIREMENT 4: DISPLAY UPLOADED FILE USING HDFS DFS -CAT
# Command: hdfs dfs -cat <hdfs_path>
# Description:
#   Streams and displays the full contents of the file stored in HDFS.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 4] Displaying Uploaded File Contents from HDFS"
echo "======================================================================"
echo "Command: hdfs dfs -cat $HDFS_TARGET_FILE"
echo "--- BEGIN HDFS FILE CONTENT ---"
hdfs dfs -cat "$HDFS_TARGET_FILE"
echo "--- END HDFS FILE CONTENT ---"
echo "[✓] File content printed successfully via 'hdfs dfs -cat'."

# ----------------------------------------------------------------------
# REQUIREMENT 5: RETRIEVE FILE FROM HDFS TO LOCAL OUTPUT DIRECTORY
# Command: hdfs dfs -get <hdfs_path> <local_path>
# Description:
#   Downloads the file from HDFS into the local filesystem.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 5] Retrieving File from HDFS to Local Output Directory"
echo "======================================================================"
rm -f "$LOCAL_DOWNLOAD_FILE"
echo "Command: hdfs dfs -get $HDFS_TARGET_FILE $LOCAL_DOWNLOAD_FILE"
hdfs dfs -get "$HDFS_TARGET_FILE" "$LOCAL_DOWNLOAD_FILE"

echo "[✓] File retrieved successfully to: $LOCAL_DOWNLOAD_FILE"
echo "Listing local output directory:"
ls -lh "$LOCAL_DOWNLOAD_FILE"

# ----------------------------------------------------------------------
# REQUIREMENT 6: COMPARE RETRIEVED FILE WITH ORIGINAL LOCAL FILE
# Command: diff -s <file1> <file2>
# Description:
#   Verifies data integrity by comparing original and retrieved files.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 6] Comparing Retrieved File with Original File"
echo "======================================================================"
echo "Command: diff -s $LOCAL_INPUT_FILE $LOCAL_DOWNLOAD_FILE"
if diff -s "$LOCAL_INPUT_FILE" "$LOCAL_DOWNLOAD_FILE"; then
    echo "[✓] Integrity Verification: The retrieved file is IDENTICAL to the original file."
else
    echo "[x] Verification Failed: Retrieved file differs from original."
    exit 1
fi

# ----------------------------------------------------------------------
# REQUIREMENT 7: DEMONSTRATE FILE DELETION USING DISPOSABLE TEST FILE
# Command: hdfs dfs -rm <hdfs_file_path>
# Description:
#   Deletes the disposable test file and verifies it no longer exists.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 7] Demonstrating File Deletion in HDFS"
echo "======================================================================"
echo "Disposable test file before deletion:"
hdfs dfs -ls "$HDFS_DISPOSABLE_FILE"

echo "Deleting disposable test file..."
echo "Command: hdfs dfs -rm $HDFS_DISPOSABLE_FILE"
hdfs dfs -rm "$HDFS_DISPOSABLE_FILE"

echo "Verifying file deletion..."
if hdfs dfs -test -e "$HDFS_DISPOSABLE_FILE"; then
    echo "[x] Error: Disposable file '$HDFS_DISPOSABLE_FILE' still exists."
    exit 1
else
    echo "[✓] Verified: Disposable file '$HDFS_DISPOSABLE_FILE' was successfully deleted."
fi

# ----------------------------------------------------------------------
# REQUIREMENT 8: DEMONSTRATE DIRECTORY DELETION USING DISPOSABLE DIRECTORY
# Command: hdfs dfs -rm -r <hdfs_directory_path>
# Description:
#   Recursively removes the disposable directory and confirms removal.
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 8] Demonstrating Directory Deletion in HDFS"
echo "======================================================================"
echo "Listing base directory before directory deletion:"
hdfs dfs -ls "$HDFS_BASE_DIR"

echo "Deleting disposable test directory..."
echo "Command: hdfs dfs -rm -r $HDFS_DISPOSABLE_DIR"
hdfs dfs -rm -r "$HDFS_DISPOSABLE_DIR"

echo "Verifying directory deletion..."
if hdfs dfs -test -e "$HDFS_DISPOSABLE_DIR"; then
    echo "[x] Error: Disposable directory '$HDFS_DISPOSABLE_DIR' still exists."
    exit 1
else
    echo "[✓] Verified: Disposable directory '$HDFS_DISPOSABLE_DIR' was successfully deleted."
fi

# ----------------------------------------------------------------------
# REQUIREMENT 9: PRESERVE /project_demo/input/sample.txt FOR MAPREDUCE
# ----------------------------------------------------------------------
echo ""
echo "======================================================================"
echo "[STEP 9] Preserving Target Input File for MapReduce Stage"
echo "======================================================================"
echo "Current HDFS directory structure under $HDFS_BASE_DIR:"
hdfs dfs -ls -R "$HDFS_BASE_DIR"

if hdfs dfs -test -e "$HDFS_TARGET_FILE"; then
    echo "[✓] Confirmed: '$HDFS_TARGET_FILE' is preserved and ready for MapReduce!"
else
    echo "[x] Error: Target input file is missing!"
    exit 1
fi

echo ""
echo "======================================================================"
echo " [SUCCESS] All 5 HDFS File Management Operations Verified Successfully!"
echo "======================================================================"
