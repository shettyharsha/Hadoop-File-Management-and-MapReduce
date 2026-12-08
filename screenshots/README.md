# Screenshots Directory

Save your lab experiment screenshots here for your college project report and viva submission.

### How to Take Screenshots on Windows:
- Press **Windows Key + Shift + S** to open the Snipping Tool.
- Drag to select the terminal window or web browser.
- Save the image into this `screenshots/` directory using the recommended filenames below.

---

### College Project Screenshot Checklist:

| # | Item Required | Suggested Filename | Source / Command / URL to Capture | What to Show in Screenshot |
|---|---|---|---|---|
| **1** | **Java & Hadoop Versions** | `01_versions.png` | Terminal: `java -version && hadoop version` | Shows OpenJDK 1.8.0_504 and Apache Hadoop 3.3.6 verified. |
| **2** | **Hadoop Services Running** | `02_jps_services.png` | Terminal: `jps` | Shows all 5 daemons: NameNode, DataNode, SecondaryNameNode, ResourceManager, NodeManager. |
| **3** | **HDFS Directory Creation** | `03_hdfs_mkdir.png` | Terminal: `hdfs dfs -mkdir -p /project_demo/input` & `hdfs dfs -ls /project_demo` | Shows `/project_demo/input` directory created in HDFS. |
| **4** | **File Upload & Listing** | `04_hdfs_upload.png` | Terminal: `hdfs dfs -put -f input/sample.txt /project_demo/input/sample.txt` | Shows `sample.txt` (437 bytes) stored in HDFS. |
| **5** | **File Retrieval & Verification**| `05_hdfs_retrieval.png` | Terminal: `diff -s input/sample.txt output/retrieved_sample.txt` | Shows successful download and diff confirmation that files are identical. |
| **6** | **File & Directory Deletion** | `06_hdfs_deletion.png` | Terminal: `hdfs dfs -rm ...` and `hdfs dfs -rm -r ...` | Shows safe deletion of disposable file and directory. |
| **7** | **MapReduce Job Execution** | `07_mapreduce_execution.png` | Terminal: `./scripts/run_wordcount.sh` | Shows YARN application submission, `map 100% reduce 100%`, and Job success. |
| **8** | **Final Word Count Output** | `08_wordcount_output.png` | Terminal: `cat output/wordcount_result.txt` | Shows tabulated word count frequencies (e.g., `Hadoop 7`, `MapReduce 4`). |
| **9** | **NameNode Web Interface** | `09_namenode_web_ui.png` | Browser: `http://localhost:9870` | Shows Hadoop 3.3.6 NameNode Overview and live DataNodes. |
| **10**| **Web Dashboard Overview** | `10_dashboard_overview.png` | Browser: `http://127.0.0.1:5000/#overview` | Shows modern Web Dashboard with active cluster status cards and daemons. |
| **11**| **Dashboard File Management** | `11_dashboard_files.png` | Browser: `http://127.0.0.1:5000/#files` | Shows HDFS File Explorer with directory navigation, upload, and view actions. |
| **12**| **Dashboard MapReduce View** | `12_dashboard_mapreduce.png`| Browser: `http://127.0.0.1:5000/#mapreduce` | Shows MapReduce run button and interactive word frequency table. |
