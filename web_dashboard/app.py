import os
import re
import subprocess
import tempfile
from flask import Flask, render_template, request, jsonify, send_file
from werkzeug.utils import secure_filename

app = Flask(__name__)

# Determine project root path
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
HDFS_ROOT_DIR = "/project_demo"
UPLOAD_TEMP_DIR = os.path.join(BASE_DIR, "web_dashboard", "temp_uploads")
os.makedirs(UPLOAD_TEMP_DIR, exist_ok=True)

WSL_HADOOP_HOME = "/usr/local/hadoop"
WSL_JAVA_HOME = "/usr/lib/jvm/java-8-openjdk-amd64"
WSL_HADOOP_ENV = [
    f"JAVA_HOME={WSL_JAVA_HOME}",
    f"HADOOP_HOME={WSL_HADOOP_HOME}",
    f"HADOOP_INSTALL={WSL_HADOOP_HOME}",
    f"HADOOP_CONF_DIR={WSL_HADOOP_HOME}/etc/hadoop",
    f"HADOOP_COMMON_HOME={WSL_HADOOP_HOME}",
    f"HADOOP_HDFS_HOME={WSL_HADOOP_HOME}",
    f"HADOOP_MAPRED_HOME={WSL_HADOOP_HOME}",
    f"YARN_HOME={WSL_HADOOP_HOME}",
    f"HADOOP_COMMON_LIB_NATIVE_DIR={WSL_HADOOP_HOME}/lib/native",
    f"HADOOP_OPTS=-Djava.library.path={WSL_HADOOP_HOME}/lib/native",
    "PATH=/usr/lib/jvm/java-8-openjdk-amd64/bin:/usr/local/hadoop/bin:/usr/local/hadoop/sbin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
]


def wsl_command(args):
    return ["wsl", "-d", "Ubuntu", "-u", "hadoop", "-e", "env", *WSL_HADOOP_ENV, *args]


def to_wsl_path(path):
    drive, rest = os.path.splitdrive(os.path.abspath(path))
    if not drive:
        raise ValueError(f"Cannot map path to WSL: {path}")
    return f"/mnt/{drive[0].lower()}{rest.replace(os.sep, '/')}"


def run_cmd(args, timeout=30):
    """
    Safely executes a command. If running on Windows, wraps via WSL Ubuntu.
    Uses argument lists (no shell injection).
    """
    try:
        if os.name == "nt":
            cmd = wsl_command(args)
        else:
            cmd = args
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return {
            "success": result.returncode == 0,
            "stdout": result.stdout.strip(),
            "stderr": result.stderr.strip(),
            "returncode": result.returncode
        }
    except subprocess.TimeoutExpired:
        return {"success": False, "stdout": "", "stderr": f"Command timed out after {timeout} seconds", "returncode": -1}
    except Exception as e:
        return {"success": False, "stdout": "", "stderr": str(e), "returncode": -1}

def sanitize_hdfs_path(rel_path):
    """
    Ensures the target HDFS path strictly remains within /project_demo.
    Prevents path traversal and rejects unauthorized absolute paths.
    """
    if not rel_path or rel_path.strip() in ["", "/", "."]:
        return HDFS_ROOT_DIR
    clean = rel_path.strip().replace("\\", "/")
    
    # Reject directory traversal attempts
    if ".." in clean.split("/"):
        raise ValueError("Path traversal attempt detected: '..' is not allowed")

    # If absolute path, it MUST start with HDFS_ROOT_DIR
    if clean.startswith("/"):
        if not clean.startswith(HDFS_ROOT_DIR):
            raise ValueError(f"Unauthorized path: Access is strictly restricted to {HDFS_ROOT_DIR}")
        parts = [p for p in clean.split("/") if p and p not in [".", ".."]]
        return "/" + "/".join(parts)
    else:
        # Relative path appended to HDFS_ROOT_DIR
        parts = [p for p in clean.split("/") if p and p not in [".", ".."]]
        return HDFS_ROOT_DIR + ("/" + "/".join(parts) if parts else "")

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/favicon.ico")
def favicon():
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🐘</text></svg>', 200, {"Content-Type": "image/svg+xml"})

@app.route("/api/status", methods=["GET"])
def get_status():
    """Returns cluster health, Java/Hadoop versions, and active daemons."""
    hdfs_check = run_cmd(["hdfs", "dfs", "-test", "-e", "/"])
    hdfs_up = hdfs_check["success"]

    # Java version
    java_res = run_cmd(["java", "-version"])
    java_ver = "Unknown"
    for line in (java_res["stderr"] + "\n" + java_res["stdout"]).splitlines():
        if "version" in line.lower():
            java_ver = line.strip()
            break

    # Hadoop version
    hadoop_res = run_cmd(["hadoop", "version"])
    hadoop_ver = "Unknown"
    for line in hadoop_res["stdout"].splitlines():
        if "hadoop" in line.lower():
            hadoop_ver = line.strip()
            break

    # Active daemons via jps
    jps_res = run_cmd(["jps"])
    daemons = []
    if jps_res["success"]:
        for line in jps_res["stdout"].splitlines():
            parts = line.strip().split()
            if len(parts) >= 2 and parts[1] != "Jps":
                daemons.append({"pid": parts[0], "name": parts[1]})

    return jsonify({
        "hdfs_up": hdfs_up,
        "java_version": java_ver,
        "hadoop_version": hadoop_ver,
        "daemons": daemons,
        "namenode_url": "http://localhost:9870",
        "yarn_url": "http://localhost:8088",
        "error": None if hdfs_up else hdfs_check["stderr"]
    })

@app.route("/api/files", methods=["GET"])
def list_files():
    """Lists files and directories under /project_demo or specified subpath."""
    subpath = request.args.get("path", HDFS_ROOT_DIR)
    try:
        target_path = sanitize_hdfs_path(subpath)
    except ValueError as e:
        return jsonify({"success": False, "error": str(e)}), 400

    cmd_res = run_cmd(["hdfs", "dfs", "-ls", target_path])
    if not cmd_res["success"]:
        # If directory doesn't exist yet, return empty list gracefully
        if "No such file" in cmd_res["stderr"]:
            return jsonify({"success": True, "path": target_path, "items": []})
        return jsonify({"success": False, "error": cmd_res["stderr"]}), 500

    items = []
    for line in cmd_res["stdout"].splitlines():
        line = line.strip()
        if not line or line.startswith("Found"):
            continue
        parts = line.split(None, 7)
        if len(parts) >= 8:
            perm, rep, owner, group, size, date, time_str, path = parts
            is_dir = perm.startswith("d")
            name = os.path.basename(path)
            items.append({
                "name": name,
                "path": path,
                "is_dir": is_dir,
                "size": int(size) if size.isdigit() else 0,
                "owner": owner,
                "group": group,
                "permissions": perm,
                "modified": f"{date} {time_str}"
            })

    return jsonify({"success": True, "path": target_path, "items": items})

@app.route("/api/mkdir", methods=["POST"])
def create_directory():
    """Creates a directory under /project_demo."""
    data = request.get_json() or {}
    dir_name = data.get("name", "").strip()
    parent_path = data.get("parent", HDFS_ROOT_DIR).strip()

    if not dir_name or not re.match(r"^[a-zA-Z0-9_\-]+$", dir_name):
        return jsonify({"success": False, "error": "Invalid directory name. Use letters, numbers, hyphens, and underscores."}), 400

    try:
        clean_parent = sanitize_hdfs_path(parent_path)
        full_path = f"{clean_parent}/{dir_name}"
    except ValueError as e:
        return jsonify({"success": False, "error": str(e)}), 400

    res = run_cmd(["hdfs", "dfs", "-mkdir", "-p", full_path])
    if res["success"]:
        return jsonify({"success": True, "message": f"Directory '{full_path}' created successfully."})
    return jsonify({"success": False, "error": res["stderr"]}), 500

@app.route("/api/upload", methods=["POST"])
def upload_file():
    """Uploads a file into HDFS under the target directory."""
    if "file" not in request.files:
        return jsonify({"success": False, "error": "No file part in the request."}), 400

    file = request.files["file"]
    if file.filename == "":
        return jsonify({"success": False, "error": "No selected file."}), 400

    filename = secure_filename(file.filename)
    if not filename:
        return jsonify({"success": False, "error": "Invalid filename."}), 400

    target_dir = request.form.get("target_dir", HDFS_ROOT_DIR)
    try:
        clean_target_dir = sanitize_hdfs_path(target_dir)
    except ValueError as e:
        return jsonify({"success": False, "error": str(e)}), 400

    temp_path = os.path.join(UPLOAD_TEMP_DIR, filename)
    file.save(temp_path)

    # Convert Windows local path to WSL path if running on Windows
    if os.name == "nt":
        wsl_temp = to_wsl_path(temp_path)
    else:
        wsl_temp = temp_path

    hdfs_dest = f"{clean_target_dir}/{filename}"
    res = run_cmd(["hdfs", "dfs", "-put", "-f", wsl_temp, hdfs_dest])

    # Clean local temp file
    try:
        os.remove(temp_path)
    except OSError:
        pass

    if res["success"]:
        return jsonify({"success": True, "message": f"File '{filename}' uploaded successfully to '{hdfs_dest}'."})
    return jsonify({"success": False, "error": res["stderr"]}), 500

@app.route("/api/cat", methods=["GET"])
def view_file():
    """Streams file content from HDFS to view in modal."""
    file_path = request.args.get("path", "")
    try:
        clean_path = sanitize_hdfs_path(file_path)
    except ValueError as e:
        return jsonify({"success": False, "error": str(e)}), 400

    res = run_cmd(["hdfs", "dfs", "-cat", clean_path], timeout=15)
    if res["success"]:
        return jsonify({"success": True, "path": clean_path, "content": res["stdout"]})
    return jsonify({"success": False, "error": res["stderr"]}), 500

@app.route("/api/download", methods=["GET"])
def download_file():
    """Downloads an HDFS file and returns it to the client browser."""
    file_path = request.args.get("path", "")
    try:
        clean_path = sanitize_hdfs_path(file_path)
    except ValueError as e:
        return jsonify({"success": False, "error": str(e)}), 400

    filename = os.path.basename(clean_path)
    temp_download = os.path.join(UPLOAD_TEMP_DIR, f"dl_{filename}")

    if os.name == "nt":
        wsl_temp = to_wsl_path(temp_download)
    else:
        wsl_temp = temp_download

    res = run_cmd(["hdfs", "dfs", "-get", "-f", clean_path, wsl_temp])
    if not res["success"] or not os.path.exists(temp_download):
        return jsonify({"success": False, "error": res["stderr"] or "Failed to download file."}), 500

    return send_file(temp_download, as_attachment=True, download_name=filename)

@app.route("/api/delete", methods=["POST"])
def delete_item():
    """Deletes a file or directory inside /project_demo."""
    data = request.get_json() or {}
    item_path = data.get("path", "")
    is_dir = data.get("is_dir", False)

    try:
        clean_path = sanitize_hdfs_path(item_path)
    except ValueError as e:
        return jsonify({"success": False, "error": str(e)}), 400

    # Safety check: Never delete the root demo directory itself
    if clean_path == HDFS_ROOT_DIR:
        return jsonify({"success": False, "error": "Cannot delete root project directory '/project_demo'."}), 403

    if is_dir:
        res = run_cmd(["hdfs", "dfs", "-rm", "-r", clean_path])
    else:
        res = run_cmd(["hdfs", "dfs", "-rm", clean_path])

    if res["success"]:
        return jsonify({"success": True, "message": f"Successfully deleted '{clean_path}'."})
    return jsonify({"success": False, "error": res["stderr"]}), 500

@app.route("/api/mapreduce/run", methods=["POST"])
def run_mapreduce():
    """Executes the MapReduce WordCount workflow."""
    if os.name == "nt":
        wsl_script = to_wsl_path(os.path.join(BASE_DIR, "scripts", "run_wordcount.sh"))
        cmd = wsl_command(["/bin/bash", wsl_script])
    else:
        cmd = [os.path.join(BASE_DIR, "scripts", "run_wordcount.sh")]

    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        return jsonify({
            "success": result.returncode == 0,
            "stdout": result.stdout,
            "stderr": result.stderr,
            "returncode": result.returncode
        })
    except subprocess.TimeoutExpired:
        return jsonify({"success": False, "error": "MapReduce job timed out after 3 minutes."}), 504
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/mapreduce/results", methods=["GET"])
def get_mapreduce_results():
    """Reads and returns the parsed word count results from output/wordcount_result.txt."""
    result_file = os.path.join(BASE_DIR, "output", "wordcount_result.txt")
    if not os.path.exists(result_file):
        return jsonify({"success": False, "error": "No MapReduce output found. Run the Word Count job first."}), 404

    word_counts = []
    total_words = 0
    try:
        with open(result_file, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                parts = line.split("\t")
                if len(parts) >= 2:
                    cnt = int(parts[1]) if parts[1].isdigit() else 1
                    word_counts.append({"word": parts[0], "count": cnt})
                    total_words += cnt

        # Sort descending by count
        word_counts.sort(key=lambda x: x["count"], reverse=True)
        return jsonify({
            "success": True,
            "items": word_counts,
            "unique_words": len(word_counts),
            "total_words": total_words
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == "__main__":
    print("=" * 70)
    print(" Hadoop File Management & MapReduce Web Dashboard")
    print(" Server running at: http://127.0.0.1:5000")
    print("=" * 70)
    app.run(host="127.0.0.1", port=5000, debug=False)
