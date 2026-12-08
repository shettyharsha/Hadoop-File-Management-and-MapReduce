# Hadoop File Management and MapReduce Implementation

A comprehensive, beginner-friendly college project demonstrating fundamental **HDFS (Hadoop Distributed File System)** file management operations, a distributed **Java MapReduce Word Count** program, and an interactive **Modern Web Dashboard** built with Python Flask and Vanilla JavaScript.

---

## 📌 Project Overview & Objectives

Apache Hadoop provides scalable distributed storage (HDFS) and distributed parallel computation (MapReduce) across clusters of commodity hardware.

This college laboratory project demonstrates both foundational pillars through three cohesive interfaces:
1. **Automated Shell Scripts:** Clean CLI execution for lab viva demonstrations.
2. **Java MapReduce Engine:** Custom `TokenizerMapper` and `IntSumReducer` compiled against Hadoop 3.3.6 and executed on YARN.
3. **Interactive Web Dashboard:** A modern, responsive web application for managing HDFS files, inspecting cluster health, and triggering MapReduce jobs directly from your browser.

All demonstrations run safely within dedicated namespaces (**`/project_demo`**, **`/project_demo/input`**, **`/project_demo/mapreduce_input`**, and **`/project_demo/mapreduce_output`**).

---

## 💻 Software & Environment Requirements

| Component | Verified Version | Installation Path / Details |
| :--- | :--- | :--- |
| **Operating System** | Ubuntu 26.04.1 LTS on Windows 11 (WSL 2) | Dedicated Linux user: `hadoop` (UID 1000) |
| **Java Runtime** | OpenJDK 8 (`1.8.0_504`) | `/usr/lib/jvm/java-8-openjdk-amd64` |
| **Java Compiler** | `javac 1.8.0_504` | Fully compatible with Hadoop bytecode |
| **Apache Hadoop** | Apache Hadoop 3.3.6 | `/usr/local/hadoop` |
| **Python & Flask** | Python 3.14 + Flask 3.1.3 | Installed on Windows host |
| **Cluster Mode** | Pseudo-Distributed Mode | NameNode RPC at `localhost:9000`, YARN at `localhost:8032` |

---

## 📁 Project Directory Structure

```text
Hadoop_File_Management_MapReduce/
├── README.md                      # Comprehensive project documentation & viva guide
├── FINAL_VERIFICATION_REPORT.md   # Official verification audit report with test tables
├── WordCount.jar                  # Packaged Java MapReduce executable archive
├── build/                         # Compiled Java bytecode (.class files)
├── input/
│   └── sample.txt                 # Original local input dataset (437 bytes, 9 lines, 63 words)
├── src/
│   ├── WordCount.java             # MapReduce Java source code (TokenizerMapper & IntSumReducer)
│   └── WordCount.jar              # Duplicate archive for convenience
├── scripts/
│   ├── setup_hadoop.sh            # Environment check and daemon starter
│   ├── file_management.sh         # Automated demonstration of all 5 HDFS file operations
│   ├── run_wordcount.sh           # Automated script to compile, build, run, & verify MapReduce
│   ├── run_dashboard.bat          # 1-click Windows launcher for Web Dashboard
│   └── run_dashboard.sh           # Linux/WSL launcher for Web Dashboard
├── web_dashboard/                 # Modern interactive Web Dashboard
│   ├── app.py                     # Flask REST backend with strict HDFS path sanitization
│   ├── static/
│   │   ├── css/style.css          # Modern blue-and-white responsive CSS stylesheet
│   │   └── js/app.js              # Vanilla JavaScript for file explorer, modals, & AJAX
│   └── templates/
│       └── index.html             # Responsive dashboard layout with sidebar & cards
├── output/                        # Verified local outputs and execution logs
│   ├── README.md                  # Catalog of all output files
│   ├── retrieved_sample.txt       # Downloaded file from HDFS (verified identical to input)
│   ├── file_management_execution.log # Terminal log of verified HDFS operations
│   ├── wordcount_result.txt       # Final Word Count frequencies downloaded from HDFS
│   └── mapreduce_execution.log    # Detailed YARN execution counters and runtime log
├── screenshots/                   # Evidence directory for laboratory reports & viva
│   └── README.md                  # 12-item checklist and capture instructions
└── tests/
    └── test_dashboard.py          # 10-point automated test suite for Web Dashboard APIs
```

---

## 🌐 Web Interface URLs

When services are running, access these interfaces directly in your Windows web browser:

| Interface | URL | Description |
| :--- | :--- | :--- |
| **Interactive Studio Dashboard** | **[http://127.0.0.1:5000](http://127.0.0.1:5000)** | Full GUI: HDFS file explorer, upload/download, MapReduce trigger, live results. |
| **HDFS NameNode UI** | **[http://localhost:9870](http://localhost:9870)** | Apache Hadoop cluster health, DataNode metrics, and HDFS block explorer. |
| **YARN ResourceManager UI** | **[http://localhost:8088](http://localhost:8088)** | Active cluster nodes, memory allocation, and MapReduce application tracking. |

The dashboard navigation includes Overview, HDFS File Manager, Upload Files, MapReduce Jobs, Job History, Storage Analytics, and System Information. File and storage figures are derived from live HDFS listings and are scoped to the listed directories; cluster capacity and persisted MapReduce history are shown as unavailable because the current Flask API does not expose them. The WordCount runner continues to use the existing `scripts/run_wordcount.sh` workflow.

---

## 🚀 How to Run the Project from Scratch

### Step 1: Start Hadoop Daemons
Open Windows PowerShell and launch your WSL environment:
```powershell
wsl -d Ubuntu -u hadoop
```
Inside Ubuntu, start the cluster services:
```bash
# Start HDFS (NameNode, DataNode, SecondaryNameNode)
start-dfs.sh

# Start YARN (ResourceManager, NodeManager)
start-yarn.sh

# Verify all 5 daemons are active
jps
```
**Expected `jps` output:**
```text
NameNode
DataNode
SecondaryNameNode
ResourceManager
NodeManager
Jps
```

### Step 2: Run CLI Demonstrations
Navigate to the project root:
```bash
cd /mnt/c/Users/HP/OneDrive/Desktop/Hadoop_File_Management_MapReduce

# 1. Run all HDFS file management operations:
./scripts/file_management.sh

# 2. Run MapReduce Word Count workflow:
./scripts/run_wordcount.sh

# 3. View final calculated word frequencies:
cat output/wordcount_result.txt
```

### Step 3: Launch the Web Dashboard
You can start the dashboard in either of two easy ways:

#### Option A: Windows (Double-click or CMD)
Double-click `scripts\run_dashboard.bat`, or in Windows PowerShell run:
```powershell
python web_dashboard\app.py
```

#### Option B: WSL Ubuntu Terminal
```bash
./scripts/run_dashboard.sh
```

Now open your web browser to: **[http://127.0.0.1:5000](http://127.0.0.1:5000)**!

---

## 🛠️ HDFS File Management Operations Reference

All five core operations are executed safely inside `/project_demo`:

| Operation | Primary Command Syntax | Description |
| :--- | :--- | :--- |
| **Create Directory** | `hdfs dfs -mkdir -p /project_demo/input` | Creates directory; `-p` ensures parent folders exist without error. |
| **Upload File** | `hdfs dfs -put -f input/sample.txt /project_demo/input/sample.txt` | Ingests local file into distributed HDFS data blocks. |
| **List & View** | `hdfs dfs -ls /project_demo/input`<br>`hdfs dfs -cat /project_demo/input/sample.txt` | Lists block metadata and streams file content to terminal. |
| **Retrieve & Diff** | `hdfs dfs -get /project_demo/input/sample.txt output/retrieved_sample.txt`<br>`diff -s input/sample.txt output/retrieved_sample.txt` | Downloads file back to local storage and validates 100% byte-for-byte integrity. |
| **Safe Deletion** | `hdfs dfs -rm /project_demo/temp_demo/disposable_sample.txt`<br>`hdfs dfs -rm -r /project_demo/temp_demo` | Deletes file (`-rm`) and folder (`-rm -r`) on disposable test data. Primary inputs preserved. |

---

## 🧠 Java MapReduce Word Count Architecture

```
[ Input: sample.txt (HDFS) ]
           │
           ▼
[ TokenizerMapper ]  ──> Breaks lines into tokens; emits <word, 1>
           │
           ▼
[ Shuffle & Sort ]   ──> Framework partitions & groups keys: <word, [1, 1, 1...]>
           │
           ▼
[ IntSumReducer ]    ──> Sums counts; emits <word, total_count>
           │
           ▼
[ Output: part-r-00000 (HDFS) ]
```

- **Compile:** `javac -classpath $(hadoop classpath) -d build/ src/WordCount.java`
- **Package:** `jar -cvf WordCount.jar -C build/ .`
- **Execute:** `hadoop jar WordCount.jar WordCount /project_demo/mapreduce_input /project_demo/mapreduce_output`
- **Results:** 43 unique words counted across 63 tokens (e.g. `Hadoop: 7`, `MapReduce: 4`, `Hello: 3`). Exact 100% precision verified against input dataset.

---

## 🛡️ Web Dashboard Security & Architecture

The Web Dashboard in `web_dashboard/` is designed for college lab security and reliability:
- **Restricted Namespace:** File operations are strictly locked to `/project_demo`.
- **Path Traversal Protection:** Input paths containing `..` or unauthorized prefixes outside `/project_demo` are rejected with HTTP 400.
- **No Arbitrary Commands:** The backend uses explicit `subprocess.run` argument lists instead of raw shell concatenation.
- **Cross-Platform Bridge:** Automatically bridges Windows and WSL environments via `wsl -d Ubuntu -u hadoop -e`.

---

## 📸 Lab Screenshot Checklist

Follow [`screenshots/README.md`](screenshots/README.md) to capture evidence for your submission report using **Windows Key + Shift + S**:
1. `01_versions.png`: `java -version && hadoop version`
2. `02_jps_services.png`: Output of `jps` showing all 5 daemons.
3. `03_hdfs_mkdir.png`: HDFS directory creation output.
4. `04_hdfs_upload.png`: File upload and listing output.
5. `05_hdfs_retrieval.png`: File download and `diff` verification.
6. `06_hdfs_deletion.png`: Clean disposable file and directory deletion.
7. `07_mapreduce_execution.png`: MapReduce job progress and success on YARN.
8. `08_wordcount_output.png`: Output of `cat output/wordcount_result.txt`.
9. `09_namenode_web_ui.png`: Browser view at `http://localhost:9870`.
10. `10_dashboard_overview.png`: Web Dashboard at `http://127.0.0.1:5000/#overview`.
11. `11_dashboard_files.png`: Web Dashboard HDFS File Explorer (`#files`).
12. `12_dashboard_mapreduce.png`: Web Dashboard Word Count results table (`#mapreduce`).

---

## ⚠️ Known Limitations & Tips

- **Reboot Persistence:** Shutting down Windows powers off the WSL 2 virtual machine. After rebooting your PC, open WSL and run `start-dfs.sh` and `start-yarn.sh` before running the dashboard or scripts.
- **Port Availability:** Ensure port `5000` (Flask), `9870` (NameNode), and `8088` (YARN) are allowed by Windows Defender Firewall for local loopback connections.
